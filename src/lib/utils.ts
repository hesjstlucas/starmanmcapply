import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** URL-safe slug from a form title; collisions resolved by caller. */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "form";
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Days since a Discord snowflake was created (account age). */
export function discordAccountAgeDays(discordId: string): number {
  // Discord epoch: 2015-01-01T00:00:00.000Z. Snowflakes encode creation time
  // in the top 42 bits — no API call needed.
  const ms = Number(BigInt(discordId) >> 22n) + 1420070400000;
  return Math.floor((Date.now() - ms) / 86_400_000);
}

/** Escape user strings used inside Discord webhook payloads (not HTML). */
export function truncate(s: string, max = 300): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}
