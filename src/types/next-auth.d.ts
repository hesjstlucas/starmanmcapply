import type { DefaultSession } from "next-auth";
import type { AppRole } from "@/lib/enums";

// Augment the NextAuth session user with our app-specific fields. The session
// callback in src/lib/auth.ts populates them from the DB on every request.
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      discordId: string;
      username: string;
      globalName: string | null;
      avatar: string | null;
      appRole: AppRole;
    } & DefaultSession["user"];
  }
}
