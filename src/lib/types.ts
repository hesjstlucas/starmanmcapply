import type { AppRole } from "./enums";

export interface SessionUser {
  id: string;
  discordId: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  appRole: AppRole;
}

export type { AppRole };
