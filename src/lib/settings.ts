import { z } from "zod";
import { db } from "./db";

/**
 * All user-editable settings live in the DB (Setting rows) and are edited from
 * the dashboard. Nothing is hardcoded: site name, colors and role mappings are
 * data, not config.
 */

export const siteSettingsSchema = z.object({
  siteName: z.string().min(1).max(60).default("Applications"),
  logoUrl: z.string().url().max(500).nullable().optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #5865F2")
    .default("#5865F2"),
  defaultTheme: z.enum(["dark", "light"]).default("dark"),
});

export const staffRolesSchema = z.object({
  // Discord role id -> app role. Owner outranks admin outranks reviewer.
  mappings: z.array(
    z.object({
      discordRoleId: z.string().min(1).max(40),
      appRole: z.enum(["owner", "admin", "reviewer"]),
    })
  ),
});

export const embedTemplatesSchema = z.object({
  submitted: z.string().max(400).default(
    "New application for {form} from {user}"
  ),
  accepted: z.string().max(400).default(
    "{user} was accepted for {form}"
  ),
  denied: z.string().max(400).default(
    "{user} was denied for {form}: {reason}"
  ),
  status_changed: z.string().max(400).default(
    "{user}'s application for {form} is now {status}"
  ),
});

export const discordSettingsSchema = z.object({
  guildId: z.string().max(40).default(""),
  // Global fallback webhook (forms may override with their own URL).
  webhookUrl: z
    .string()
    .max(500)
    .refine((u) => u === "" || u.startsWith("https://"), "Must be https or empty")
    .default(""),
  botEnabled: z.boolean().default(false),
  acceptedRoleId: z.string().max(40).default(""),
});

export type SiteSettings = z.infer<typeof siteSettingsSchema>;
export type StaffRoles = z.infer<typeof staffRolesSchema>;
export type EmbedTemplates = z.infer<typeof embedTemplatesSchema>;
export type DiscordSettings = z.infer<typeof discordSettingsSchema>;

const DEFAULTS = {
  site: siteSettingsSchema.parse({}),
  staffRoles: staffRolesSchema.parse({ mappings: [] }),
  embeds: embedTemplatesSchema.parse({}),
  discord: discordSettingsSchema.parse({}),
} as const;

/** Read a Setting row, merging stored JSON over schema defaults. */
async function readSetting<S extends z.ZodTypeAny>(
  key: string,
  schema: S,
  fallback: z.infer<S>
): Promise<z.infer<S>> {
  const row = await db.setting.findUnique({ where: { key } });
  if (!row) return fallback;
  try {
    return schema.parse({ ...fallback, ...JSON.parse(row.value) }) as z.infer<S>;
  } catch {
    return fallback; // corrupted or incompatible payload — use defaults
  }
}

export const getSiteSettings = () =>
  readSetting("site", siteSettingsSchema, DEFAULTS.site);
export const getStaffRoles = () =>
  readSetting("staffRoles", staffRolesSchema, DEFAULTS.staffRoles);
export const getEmbedTemplates = () =>
  readSetting("embedTemplates", embedTemplatesSchema, DEFAULTS.embeds);
export const getDiscordSettings = () =>
  readSetting("discord", discordSettingsSchema, DEFAULTS.discord);

/** Upsert a Setting row after schema validation. */
export async function writeSetting(key: string, value: unknown): Promise<void> {
  await db.setting.upsert({
    where: { key },
    update: { value: JSON.stringify(value) },
    create: { key, value: JSON.stringify(value) },
  });
}

export async function getAllSettings() {
  const [site, staffRoles, embeds, discord] = await Promise.all([
    getSiteSettings(),
    getStaffRoles(),
    getEmbedTemplates(),
    getDiscordSettings(),
  ]);
  return { site, staffRoles, embeds, discord };
}
