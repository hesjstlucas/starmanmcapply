import { NextRequest } from "next/server";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail, zodErrorMessage } from "@/lib/api";
import { db } from "@/lib/db";
import { formInputSchema } from "@/lib/forms-schema";
import { slugify } from "@/lib/utils";
import { audit } from "@/lib/audit";

export async function GET() {
  const staff = await getApiStaff("admin");
  if (!staff) return fail("Not allowed.", 403);

  const forms = await db.form.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { applications: true } } },
  });
  return ok({ forms });
}

export async function POST(req: NextRequest) {
  const staff = await getApiStaff("admin");
  if (!staff) return fail("Not allowed.", 403);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail("Invalid request body.");
  }

  const parsed = formInputSchema.safeParse(raw);
  if (!parsed.success) return fail(zodErrorMessage(parsed.error), 422);

  const input = parsed.data;

  // Unique slug derived from the title.
  let slug = slugify(input.title);
  const clash = await db.form.findUnique({ where: { slug } });
  if (clash) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const form = await db.form.create({
    data: {
      title: input.title,
      slug,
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

  await audit(db, {
    actorId: staff.id,
    action: "form.create",
    targetType: "form",
    targetId: form.id,
    meta: { title: form.title },
  });

  return ok({ form });
}
