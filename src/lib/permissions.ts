import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { atLeast, type AppRole } from "./enums";
import type { SessionUser } from "./types";

export type { SessionUser };

/**
 * Role guards for server components and route handlers.
 * Roles: owner > admin > reviewer. Rank comparison lives in enums.ts.
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(min: AppRole): Promise<SessionUser> {
  const user = await requireUser();
  if (!atLeast(user.appRole, min)) redirect("/dashboard?error=forbidden");
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  return requireRole("reviewer");
}

/** Route-handler variants: return null instead of redirecting. */
export async function getApiUser(): Promise<SessionUser | null> {
  return getCurrentUser();
}

export async function getApiStaff(min: AppRole): Promise<SessionUser | null> {
  const user = await getCurrentUser();
  if (!user || !atLeast(user.appRole, min)) return null;
  return user;
}
