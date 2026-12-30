import { NextRequest } from "next/server";
import { z } from "zod";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail, zodErrorMessage } from "@/lib/api";
import { db } from "@/lib/db";
import {
  writeSetting,
  siteSettingsSchema,
  staffRolesSchema,
  embedTemplatesSchema,
  discordSettingsSchema,
} from "@/lib/settings";
import { audit } from "@/lib/audit";

const bodySchema = z.object({
  site: siteSettingsSchema.optional(),
  staffRoles: staffRolesSchema.optional(),
  embeds: embedTemplatesSchema.optional(),
  discord: discordSettingsSchema.optional(),
});

export async function PATCH(req: NextRequest) {
  const staff = await getApiStaff("owner");
  if (!staff) return fail("Only the owner can change settings.", 403);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return fail("Invalid request body.");
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return fail(zodErrorMessage(parsed.error), 422);

  const { site, staffRoles, embeds, discord } = parsed.data;

  if (site) await writeSetting("site", site);
  if (staffRoles) await writeSetting("staffRoles", staffRoles);
  if (embeds) await writeSetting("embedTemplates", embeds);
  if (discord) await writeSetting("discord", discord);

  await audit(db, {
    actorId: staff.id,
    action: "settings.update",
    targetType: "setting",
    meta: {
      keys: [
        site && "site",
        staffRoles && "staffRoles",
        embeds && "embedTemplates",
        discord && "discord",
      ].filter(Boolean),
    },
  });

  return ok({ saved: true });
}
