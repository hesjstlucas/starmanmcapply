import { db } from "../db";
import { getEmbedTemplates, getDiscordSettings } from "../settings";
import { truncate } from "../utils";

/**
 * Discord webhook notifications. Per-form webhook overrides the global one.
 * Embed descriptions come from editable templates with placeholders:
 * {user} {form} {status} {reason}
 */

export type NotifyKind = "submitted" | "accepted" | "denied" | "status_changed";

export interface NotifyInput {
  kind: NotifyKind;
  siteName: string;
  formTitle: string;
  formWebhookUrl: string;
  formWebhookEnabled: boolean;
  applicantTag: string;
  statusLabel: string;
  reason?: string | null;
}

export function renderTemplate(
  template: string,
  vars: {
    user: string;
    form: string;
    status: string;
    reason: string;
    site: string;
  }
): string {
  return template
    .replaceAll("{user}", vars.user)
    .replaceAll("{form}", vars.form)
    .replaceAll("{status}", vars.status)
    .replaceAll("{reason}", vars.reason || "—")
    .replaceAll("{site}", vars.site);
}

const ACCENT_BY_KIND: Record<NotifyKind, number> = {
  // Decimal Discord embed colors.
  submitted: 0x5865f2, // blurple
  accepted: 0x57f287, // green
  denied: 0xed4245, // red
  status_changed: 0xfee75c, // yellow
};

export async function sendDiscordNotification(input: NotifyInput): Promise<void> {
  if (!input.formWebhookEnabled) return;
  const url = input.formWebhookUrl || (await getDiscordSettings()).webhookUrl;
  if (!url || !url.startsWith("https://")) return;

  const templates = await getEmbedTemplates();
  const text = renderTemplate(templates[input.kind] ?? "", {
    user: input.applicantTag,
    form: input.formTitle,
    status: input.statusLabel,
    reason: input.reason ?? "",
    site: input.siteName,
  });

  const payload = {
    username: `${input.siteName} — Applications`,
    embeds: [
      {
        title: input.formTitle,
        description: text,
        color: ACCENT_BY_KIND[input.kind],
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // Never let notification failures break the main flow.
  }
}
