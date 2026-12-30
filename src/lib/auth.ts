import "server-only";
import { getServerSession, type NextAuthOptions } from "next-auth";
import Discord from "next-auth/providers/discord";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";
import { db } from "./db";
import { getStaffRoles } from "./settings";
import { ROLE_RANK, type AppRole } from "./enums";
import type { SessionUser } from "./permissions";

/**
 * Discord-only auth. Database sessions via the Prisma adapter.
 * App role resolution happens at login: the user's Discord guild roles are
 * fetched and mapped through the staff-role table in Settings.
 */

// discord.com requests the guilds.members scope to read a member's roles.
const GUILDS_MEMBERS_SCOPE = "identify email guilds guilds.members.read";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db) as Adapter,
  providers: [
    Discord({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      authorization: { params: { scope: GUILDS_MEMBERS_SCOPE } },
    }),
  ],
  session: { strategy: "database" },
  callbacks: {
    async session({ session, user }) {
      if (!session.user) throw new Error("No user in session.");
      const dbUser = await db.user.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          discordId: true,
          username: true,
          globalName: true,
          avatar: true,
          appRole: true,
          banned: true,
        },
      });
      if (!dbUser || dbUser.banned) {
        throw new Error("Account no longer allowed to sign in.");
      }
      session.user.id = dbUser.id;
      session.user.discordId = dbUser.discordId;
      session.user.username = dbUser.username;
      session.user.globalName = dbUser.globalName;
      session.user.avatar = dbUser.avatar;
      session.user.appRole = dbUser.appRole as AppRole;
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      // Runs on every login: refresh Discord data and resolve the app role.
      const dbUser = await db.user.findUnique({ where: { id: user.id } });
      if (!dbUser) return;
      if (dbUser.banned) return;

      const { syncUserFromDiscord } = await import("./discord/api");
      await syncUserFromDiscord(dbUser.discordId, dbUser.id);

      // Bootstrap: first account to sign in claims Owner, unless
      // OWNER_DISCORD_ID pins it to a specific Discord user.
      const ownerExists = await db.user.findFirst({ where: { appRole: "owner" } });
      if (!ownerExists) {
        const pinned = process.env.OWNER_DISCORD_ID;
        if (!pinned || pinned === dbUser.discordId) {
          await db.user.update({
            where: { id: dbUser.id },
            data: { appRole: "owner" },
          });
        }
      }
    },
  },
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const sessionUserId = session?.user?.id;
  if (!sessionUserId) return null;
  const u = await db.user.findUnique({
    where: { id: sessionUserId },
    select: {
      id: true,
      discordId: true,
      username: true,
      globalName: true,
      avatar: true,
      appRole: true,
      banned: true,
    },
  });
  if (!u || u.banned) return null;
  return {
    id: u.id,
    discordId: u.discordId,
    username: u.username,
    globalName: u.globalName,
    avatar: u.avatar,
    appRole: u.appRole as AppRole,
  };
}

export function highestRole(roles: AppRole[]): AppRole {
  return roles.reduce<AppRole>(
    (best, r) => (ROLE_RANK[r] > ROLE_RANK[best] ? r : best),
    "none"
  );
}
