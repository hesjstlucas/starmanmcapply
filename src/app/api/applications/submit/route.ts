import { NextRequest } from "next/server";
import { submitApplication, GateFailure } from "@/lib/applications";
import { getApiUser } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { STATUS_LABEL } from "@/lib/status";
import { sendDiscordNotification } from "@/lib/discord/notifications";
import { getSiteSettings } from "@/lib/settings";
import { discordTag } from "@/lib/discord/api";
import type { ApplicationStatus } from "@/lib/enums";

export async function POST(req: NextRequest) {
  const user = await getApiUser();
  if (!user) return fail("Sign in to submit an application.", 401);

  let body: { formId?: string; answers?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request body.");
  }
  if (!body?.formId || typeof body.answers !== "object") {
    return fail("Missing formId or answers.");
  }

  try {
    const { applicationId } = await submitApplication(
      { formId: body.formId, answers: body.answers ?? {} },
      { id: user.id, discordId: user.discordId },
      req.headers.get("x-forwarded-for") ?? "local"
    );

    // Post-commit notification (never blocks the decision path on failure).
    const app = await db.application.findUnique({
      where: { id: applicationId },
      include: { form: true, user: true },
    });
    if (app) {
      const site = await getSiteSettings();
      await sendDiscordNotification({
        kind: "submitted",
        siteName: site.siteName,
        formTitle: app.form.title,
        formWebhookUrl: app.form.webhookUrl,
        formWebhookEnabled: app.form.webhookEnabled,
        applicantTag: discordTag(app.user),
        statusLabel: STATUS_LABEL[app.status as ApplicationStatus],
      });
    }

    return ok({ applicationId });
  } catch (err) {
    if (err instanceof GateFailure) {
      const messages: Record<string, string> = {
        form_closed: "This application just closed. Your answers were saved locally.",
        already_open: "You already have an open application for this form.",
        cooldown: "You're on cooldown after your last rejection — try again later.",
        account_age: "Your Discord account is too new for this application.",
        role_required: "You need a specific Discord role to apply here.",
        max_open_apps: "The team has reached its application limit for now.",
        validation: err.message,
        not_found: "Application form not found.",
        not_authenticated: "Sign in to submit.",
      };
      return fail(messages[err.code] ?? "Submission failed.", 400, { code: err.code });
    }
    console.error("submit failed", err);
    return fail("Something went wrong submitting. Try again.", 500);
  }
}
