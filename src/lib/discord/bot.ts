import "server-only";
import type { Client, TextChannel } from "discord.js";

/**
 * Optional bot mode. Enabled only when DISCORD_BOT_TOKEN is set; discord.js is
 * imported lazily so normal deployments never pay for it.
 */

const g = globalThis as unknown as { __staffAppBot?: Promise<Client> | null };

async function getBot(): Promise<Client | null> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return null;

  if (g.__staffAppBot) return g.__staffAppBot;
  g.__staffAppBot = (async () => {
    const { Client, GatewayIntentBits } = await import("discord.js");
    const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });
    await client.login(token);
    return client;
  })();
  return g.__staffAppBot;
}

/** DM the applicant when a decision is made. Best-effort. */
export async function dmApplicant(
  discordId: string,
  message: string
): Promise<void> {
  try {
    const client = await getBot();
    if (!client) return;
    const user = await client.users.fetch(discordId);
    await user.send(message);
  } catch {
    // DMs may be closed or the bot offline — decisions must not fail over it.
  }
}

/** Assign the configured role to a user after acceptance. Best-effort. */
export async function grantAcceptedRole(discordId: string): Promise<void> {
  try {
    const guildId = process.env.DISCORD_GUILD_ID;
    const roleId = process.env.DISCORD_ACCEPTED_ROLE_ID;
    if (!guildId || !roleId) return;
    const client = await getBot();
    if (!client) return;
    const guild = await client.guilds.fetch(guildId);
    const member = await guild.members.fetch(discordId);
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId, "Staff application accepted");
    }
  } catch {
    // Missing hierarchy or permissions — logged nowhere, ignored.
  }
}
