import { NextResponse } from "next/server";

/**
 * JSON helpers for route handlers. Every API route returns via ok()/fail() so
 * response shapes stay consistent for the client fetchers.
 */
export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** First zod issue message, for field-level client display. */
export function zodErrorMessage(err: { issues: { message: string; path: (string | number | symbol)[] }[] }): string {
  const first = err.issues[0];
  if (!first) return "Validation failed";
  const path = first.path.join(".");
  return path ? `${path}: ${first.message}` : first.message;
}
