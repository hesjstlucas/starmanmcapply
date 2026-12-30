import { db } from "./db";
import type { FormFieldInput } from "./forms-schema";
import {
  isFieldVisible,
  normalizeAnswers,
  type AnswerValue,
} from "./validation";
import { OPEN_STATUSES } from "./enums";

/**
 * Submit pipeline — the heart of the product. Every eligibility gate runs
 * before/inside the submit transaction, so two simultaneous submits or a form
 * closed mid-fill can never produce an invalid application.
 */

export interface FieldRow {
  id: string;
  type: string;
  required: boolean;
  visibleIf: string | null;
  options: string | null;
  regex: string | null;
  minLength: number | null;
  maxLength: number | null;
  label: string;
}

export type GateError =
  | "form_closed"
  | "already_open"
  | "cooldown"
  | "account_age"
  | "role_required"
  | "max_open_apps"
  | "validation"
  | "not_authenticated"
  | "not_found";

export class GateFailure extends Error {
  constructor(
    public code: GateError,
    message?: string
  ) {
    super(message ?? code);
  }
}

/** Parse a stored FormField row into the shared FormFieldInput shape. */
export function fieldRowToInput(row: FieldRow): FormFieldInput {
  return {
    id: row.id,
    type: row.type as FormFieldInput["type"],
    label: row.label,
    description: "",
    placeholder: "",
    required: row.required,
    minLength: row.minLength,
    maxLength: row.maxLength,
    regex: row.regex,
    options: row.options
      ? (JSON.parse(row.options) as FormFieldInput["options"])
      : null,
    visibleIf: row.visibleIf
      ? (JSON.parse(row.visibleIf) as FormFieldInput["visibleIf"])
      : null,
  };
}

/** Days since a Discord snowflake was created (account age, no API call). */
export function accountAgeDaysFromSnowflake(discordId: string): number {
  const ms = Number(BigInt(discordId) >> 22n) + 1420070400000;
  return Math.floor((Date.now() - ms) / 86_400_000);
}

export async function submitApplication(
  input: { formId: string; answers: Record<string, unknown> },
  user: { id: string; discordId: string },
  ipKey: string
): Promise<{ applicationId: string }> {
  // Rate limit before touching the DB.
  const { rateLimit, LIMITS } = await import("./rate-limit");
  const rl = rateLimit(
    `submit:${user.id}`,
    LIMITS.submit.limit,
    LIMITS.submit.windowMs
  );
  if (!rl.ok) {
    throw new GateFailure(
      "validation",
      `Too many submissions. Try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minutes.`
    );
  }

  const form = await db.form.findUnique({
    where: { id: input.formId },
    include: { fields: { orderBy: { order: "asc" } } },
  });
  if (!form || form.fields.length === 0) throw new GateFailure("not_found");

  const dbUser = await db.user.findUnique({ where: { id: user.id } });
  if (!dbUser) throw new GateFailure("not_authenticated");

  const ctx = {
    form,
    user: {
      id: dbUser.id,
      discordId: dbUser.discordId,
      roles: JSON.parse(dbUser.roles) as string[],
    },
    now: new Date(),
  };

  // Coerce raw answers through the shared zod schema (server = source of
  // truth). Hidden fields are stripped so visibility tricks can't pass.
  const { buildFormSchema } = await import("./validation");
  const fieldInputs = form.fields.map((f) =>
    fieldRowToInput(f as unknown as FieldRow)
  );
  const { schema } = buildFormSchema(fieldInputs, { coerceHidden: true });

  let cleaned: Record<string, AnswerValue>;
  try {
    const parsed = schema.parse(input.answers);
    cleaned = normalizeAnswers(
      fieldInputs,
      parsed as Record<string, AnswerValue>
    );
  } catch (err) {
    throw new GateFailure(
      "validation",
      err instanceof Error ? err.message : "Invalid answers"
    );
  }

  // Eligibility gates — cheap checks first.
  if (!ctx.form.isOpen) throw new GateFailure("form_closed");
  if (
    ctx.form.requiredRoleId &&
    !ctx.user.roles.includes(ctx.form.requiredRoleId)
  ) {
    throw new GateFailure("role_required");
  }

  const accountAge = accountAgeDaysFromSnowflake(ctx.user.discordId);
  if (
    ctx.form.minAccountAgeDays > 0 &&
    accountAge < ctx.form.minAccountAgeDays
  ) {
    throw new GateFailure("account_age");
  }

  const prior = await db.application.findMany({
    where: { formId: ctx.form.id, userId: ctx.user.id },
    orderBy: { createdAt: "desc" },
  });

  if (prior.some((a) => OPEN_STATUSES.includes(a.status as never))) {
    throw new GateFailure("already_open");
  }

  const lastDenied = prior.find((a) => a.status === "denied");
  if (
    lastDenied?.decidedAt &&
    ctx.form.cooldownDays > 0 &&
    Date.now() - new Date(lastDenied.decidedAt).getTime() <
      ctx.form.cooldownDays * 86_400_000
  ) {
    throw new GateFailure("cooldown");
  }

  // The transaction re-checks the racy conditions before committing.
  const applicationId = await db.$transaction(async (tx) => {
    const openCount = await tx.application.count({
      where: { formId: ctx.form.id, status: { in: OPEN_STATUSES } },
    });
    if (ctx.form.maxOpenApps > 0 && openCount >= ctx.form.maxOpenApps) {
      throw new GateFailure("max_open_apps");
    }

    // Race guard: no other non-draft application for this user+form.
    const dup = await tx.application.count({
      where: {
        formId: ctx.form.id,
        userId: ctx.user.id,
        status: { in: OPEN_STATUSES },
      },
    });
    if (dup > 0) throw new GateFailure("already_open");

    // Promote (or create) the draft row.
    const draft = await tx.application.findFirst({
      where: { formId: ctx.form.id, userId: ctx.user.id, status: "draft" },
    });

    const dataJson = JSON.stringify(cleaned);
    let appId: string;

    if (draft) {
      await tx.application.update({
        where: { id: draft.id },
        data: {
          status: "submitted",
          data: dataJson,
          submittedAt: ctx.now,
          updatedAt: ctx.now,
        },
      });
      appId = draft.id;
    } else {
      const created = await tx.application.create({
        data: {
          formId: ctx.form.id,
          userId: ctx.user.id,
          status: "submitted",
          data: dataJson,
          submittedAt: ctx.now,
        },
      });
      appId = created.id;
    }

    // Flatten answers into Response rows (unique per application+field).
    await tx.response.deleteMany({ where: { applicationId: appId } });
    const rows = Object.entries(cleaned).map(([fieldId, value]) => ({
      applicationId: appId,
      fieldId,
      value: Array.isArray(value)
        ? JSON.stringify(value)
        : value === null
          ? ""
          : String(value),
    }));
    if (rows.length > 0) {
      await tx.response.createMany({ data: rows });
    }

    await tx.auditLog.create({
      data: {
        actorId: ctx.user.id,
        action: "application.submit",
        targetType: "application",
        targetId: appId,
        meta: JSON.stringify({ formId: ctx.form.id, formTitle: form.title }),
      },
    });

    return appId;
  });

  return { applicationId };
}
