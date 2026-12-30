import { NextRequest } from "next/server";
import { z } from "zod";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { sendDiscordNotification } from "@/lib/discord/notifications";
import { dmApplicant, grantAcceptedRole } from "@/lib/discord/bot";
import { getSiteSettings, getEmbedTemplates } from "@/lib/settings";
import { discordTag } from "@/lib/discord/api";
import { renderTemplate } from "@/lib/discord/notifications";
import { STATUS_LABEL, DECISION_LABEL, type DecisionKind } from "@/lib/status";
import type { ApplicationStatus } from "@/lib/enums";

const bodySchema = z.object({
  action: z.enum(["accept", "deny", "interview", "info", "reopen"]),
  reason: z.string().max(2000).optional(),
});

const ACTION_TO_STATUS: Record<string, ApplicationStatus> = {
  accept: "accepted",
  deny: "denied",
  interview: "interview",
  info: "info_requested",
  reopen: "submitted",
};

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const staff = await getApiStaff("reviewer");
  if (!staff) return fail("Not allowed.", 403);

  const rl = rateLimit(`decision:${staff.id}`, LIMITS.decision.limit, LIMITS.decision.windowMs);
  if (!rl.ok) return fail("Slow down a moment.", 429);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("Invalid decision payload.");
  }

  const app = await db.application.findUnique({
    where: { id: params.id },
    include: { form: true, user: true },
  });
  if (!app) return fail("Application not found.", 404);
  if (app.status === "draft") return fail("Finish the application first — it's still a draft.");

  const nextStatus = ACTION_TO_STATUS[body.action];
  if (app.status === nextStatus) {
    return fail(`Already ${STATUS_LABEL[nextStatus].toLowerCase()}.`);
  }

  // Reason rules: required to deny or ask for info, optional elsewhere,
  // always delivered to the applicant.
  const reason = body.reason?.trim() ?? "";
  if ((body.action === "deny" || body.action === "info") && !reason) {
    return fail("A reason is required for this action.");
  }

  const actionAudit = {
    accept: "application.accept",
    deny: "application.deny",
    interview: "application.interview",
    info: "application.info_request",
    reopen: "application.reopen",
  } as const;

  await db.$transaction(async (tx) => {
    await tx.application.update({
      where: { id: app.id },
      data: {
        status: nextStatus,
        decisionReason: reason || null,
        decidedById: staff.id,
        decidedAt: new Date(),
      },
    });
    await audit(tx, {
      actorId: staff.id,
      action: actionAudit[body.action as keyof typeof actionAudit],
      targetType: "application",
      targetId: app.id,
      meta: {
        from: app.status,
        to: nextStatus,
        reason: reason || undefined,
        formTitle: app.form.title,
        applicant: app.user.username,
      },
    });
  });

  // Notifications — best-effort, after commit.
  const site = await getSiteSettings();
  const tag = discordTag(app.user);
  const statusLabel = STATUS_LABEL[nextStatus];
  const kind =
    nextStatus === "accepted"
      ? "accepted"
      : nextStatus === "denied"
        ? "denied"
        : "status_changed";

  await sendDiscordNotification({
    kind,
    siteName: site.siteName,
    formTitle: app.form.title,
    formWebhookUrl: app.form.webhookUrl,
    formWebhookEnabled: app.form.webhookEnabled,
    applicantTag: tag,
    statusLabel,
    reason,
  });

  // Bot mode: DM the applicant; auto-role on acceptance.
  if (site.siteName) {
    const templates = await getEmbedTemplates();
    const dmText = renderTemplate(
      templates[kind === "accepted" ? "accepted" : kind === "denied" ? "denied" : "status_changed"],
      { user: tag, form: app.form.title, status: statusLabel, reason, site: site.siteName }
    );
    await dmApplicant(app.user.discordId, `${site.siteName}: ${dmText}`);
  }
  if (nextStatus === "accepted") {
    await grantAcceptedRole(app.user.discordId);
  }

  return ok({ status: nextStatus });
}
