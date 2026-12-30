import { NextRequest } from "next/server";
import { getApiUser } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  const user = await getApiUser();
  if (!user) return ok({ saved: false }); // drafts are best-effort when signed out

  let body: { formId?: string; answers?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request body.");
  }
  if (!body?.formId) return fail("Missing formId.");

  const form = await db.form.findUnique({
    where: { id: body.formId },
    select: { id: true },
  });
  if (!form) return fail("Form not found.", 404);

  // One in-progress draft per user+form: find-then-update, never duplicate.
  const existing = await db.application.findFirst({
    where: { formId: form.id, userId: user.id, status: "draft" },
  });

  if (existing) {
    await db.application.update({
      where: { id: existing.id },
      data: { data: JSON.stringify(body.answers ?? {}) },
    });
  } else {
    await db.application.create({
      data: {
        formId: form.id,
        userId: user.id,
        status: "draft",
        data: JSON.stringify(body.answers ?? {}),
      },
    });
  }

  return ok({ saved: true });
}
