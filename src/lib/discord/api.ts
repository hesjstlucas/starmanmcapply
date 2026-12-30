import { REST } from "@discordjs/rest";
import { Routes } from "discord-api-types/v10";
import { db } from "../db";
import { getStaffRoles } from "../settings";

/**
 * Discord REST helpers. Only used at login and for role sync — no gateway
 * connection unless bot mode is enabled.
 */

/** Fetch the member's guild roles with a bot token, when one is configured. */
async function fetchMemberRolesWithBot(
  guildId: string,
  userId: string,
  botToken: string
): Promise<string[] | null> {
  try {
    const botRest = new REST({ version: "10" }).setToken(botToken);
    const member = (await botRest.get(Routes.guildMember(guildId, userId))) as {
      roles?: string[];
    };
    return member.roles ?? null;
  } catch {
    return null; // member left the guild, bot absent, or token invalid
  }
}

/** OAuth fallback: read the member's roles with the user's own access token. */
async function fetchMemberRolesWithOAuth(
  guildId: string,
  accessToken: string
): Promise<string[] | null> {
  try {
    const userRest = new REST({ version: "10" }).setToken(accessToken);
    const member = (await userRest.get(
      Routes.guildMember(guildId, "@me")
    )) as { roles?: string[] };
    return member.roles ?? null;
  } catch {
    return null;
  }
}

type AppRoleLike = "owner" | "admin" | "reviewer" | "none";
const RANK: Record<AppRoleLike, number> = { owner: 3, admin: 2, reviewer: 1, none: 0 };

/**
 * Called on every sign-in: refresh guild roles and resolve the app role from
 * the configured Discord-role mappings. Bot token first, OAuth token fallback.
 */
export async function syncUserFromDiscord(
  discordId: string,
  userId: string,
  oauthAccessToken?: string | null
): Promise<void> {
  const guildId = process.env.DISCORD_GUILD_ID;
  const botToken = process.env.DISCORD_BOT_TOKEN;

  let guildRoles: string[] | null = null;
  if (guildId && botToken) {
    guildRoles = await fetchMemberRolesWithBot(guildId, discordId, botToken);
  }
  if (!guildRoles && guildId && oauthAccessToken) {
    guildRoles = await fetchMemberRolesWithOAuth(guildId, oauthAccessToken);
  }

  const { mappings } = await getStaffRoles();
  let appRole: AppRoleLike = "none";
  if (guildRoles) {
    for (const m of mappings) {
      if (guildRoles.includes(m.discordRoleId)) {
        if (RANK[m.appRole] > RANK[appRole]) appRole = m.appRole;
      }
    }
  }

  await db.user.update({
    where: { id: userId },
    data: { roles: JSON.stringify(guildRoles ?? []) },
  });
  await db.user.update({
    where: { id: userId },
    data: { appRole },
  });
}

export function discordAvatarUrl(
  discordId: string,
  avatarHash: string | null
): string | null {
  if (!avatarHash) return null;
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatarHash}.png?size=128`;
}

export function discordTag(user: {
  globalName: string | null;
  username: string;
}): string {
  return user.globalName ?? user.username;
}
