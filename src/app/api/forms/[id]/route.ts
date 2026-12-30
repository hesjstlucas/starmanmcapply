import { NextRequest } from "next/server";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail, zodErrorMessage } from "@/lib/api";
import { db } from "@/lib/db";
import { formInputSchema } from "@/lib/forms-schema";
import { audit } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const staff = await getApiStaff("admin");
  if (!staff) return fail("Not allowed.", 403);

  const existing = await db.form.findUnique({
    where: { id: params.id },
    select: { id: true },
  });
  if (!existing) return fail("Form not found.", 404);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail("Invalid request body.");
  }

  const parsed = formInputSchema.safeParse(raw);
  if (!parsed.success) return fail(zodErrorMessage(parsed.error), 422);
  const input = parsed.data;

  // Replace-all strategy for fields: the builder always sends the full list.
  const form = await db.$transaction(async (tx) => {
    await tx.formField.deleteMany({ where: { formId: existing.id } });
    return tx.form.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        description: input.description ?? "",
        bannerImage: input.bannerImage || null,
        isOpen: input.isOpen,
        maxOpenApps: input.maxOpenApps,
        cooldownDays: input.cooldownDays,
        minAccountAgeDays: input.minAccountAgeDays,
        requiredRoleId: input.requiredRoleId ?? "",
        webhookUrl: input.webhookUrl ?? "",
        webhookEnabled: input.webhookEnabled,
        fields: {
          create: input.fields.map((f, i) => ({
            type: f.type,
            label: f.label,
            description: f.description,
            placeholder: f.placeholder,
            required: f.required,
            minLength: f.minLength ?? null,
            maxLength: f.maxLength ?? null,
            regex: f.regex || null,
            options: f.options ? JSON.stringify(f.options) : null,
            visibleIf: f.visibleIf ? JSON.stringify(f.visibleIf) : null,
            order: i,
          })),
        },
      },
    });
  });

  await audit(db, {
    actorId: staff.id,
    action: "form.update",
    targetType: "form",
    targetId: form.id,
    meta: { title: form.title },
  });

  return ok({ form });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const staff = await getApiStaff("admin");
  if (!staff) return fail("Not allowed.", 403);

  const existing = await db.form.findUnique({
    where: { id: params.id },
    include: { _count: { select: { applications: true } } },
  });
  if (!existing) return fail("Form not found.", 404);

  // Keep the record history: archived forms close instead of disappearing.
  if (existing._count.applications > 0) {
    await db.form.update({
      where: { id: existing.id },
      data: { isOpen: false },
    });
    return ok({ archived: true });
  }

  await db.form.delete({ where: { id: existing.id } });
  await audit(db, {
    actorId: staff.id,
    action: "form.delete",
    targetType: "form",
    targetId: existing.id,
    meta: { title: existing.title },
  });
  return ok({ deleted: true });
}
