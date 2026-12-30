import { requireRole } from "@/lib/permissions";
import { FormBuilder } from "../form-builder";

export default async function NewFormPage() {
  await requireRole("admin");
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">New form</h1>
      <p className="mt-2 text-muted-foreground">
        Fields, limits and notifications, all in one place.
      </p>
      <div className="mt-8">
        <FormBuilder mode="new" />
      </div>
    </div>
  );
}
