import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/permissions";
import { FormBuilder } from "../form-builder";

export const dynamic = "force-dynamic";

export default async function EditFormPage({
  params,
}: {
  params: { id: string };
}) {
  await requireRole("admin");

  const form = await db.form.findUnique({
    where: { id: params.id },
    include: { fields: { orderBy: { order: "asc" } } },
  });
  if (!form) notFound();

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{form.title}</h1>
      <p className="mt-2 text-muted-foreground">
        Changes apply immediately. Applicants see the new version on their next visit.
      </p>
      <div className="mt-8">
        <FormBuilder
          mode="edit"
          formId={form.id}
          initial={{
            title: form.title,
            description: form.description,
            bannerImage: form.bannerImage ?? "",
            isOpen: form.isOpen,
            maxOpenApps: form.maxOpenApps,
            cooldownDays: form.cooldownDays,
            minAccountAgeDays: form.minAccountAgeDays,
            requiredRoleId: form.requiredRoleId,
            webhookUrl: form.webhookUrl,
            webhookEnabled: form.webhookEnabled,
            fields: form.fields.map((f) => ({
              id: f.id,
              type: f.type as FormBuilderField["type"],
              label: f.label,
              description: f.description,
              placeholder: f.placeholder,
              required: f.required,
              minLength: f.minLength,
              maxLength: f.maxLength,
              regex: f.regex,
              options: f.options ? JSON.parse(f.options) : null,
              visibleIf: f.visibleIf ? JSON.parse(f.visibleIf) : null,
            })),
          }}
        />
      </div>
    </div>
  );
}

export type FormBuilderField = {
  id?: string;
  type: string;
  label: string;
  description: string;
  placeholder: string;
  required: boolean;
  minLength: number | null;
  maxLength: number | null;
  regex: string | null;
  options: { value: string; label: string }[] | null;
  visibleIf: { fieldId: string; operator: string; value: string } | null;
};
