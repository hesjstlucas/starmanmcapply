import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { isDevLoginEnabled } from "@/lib/dev-login";

/**
 * Dev login bypass endpoint. Only works when isDevLoginEnabled() — see
 * src/lib/dev-login.ts. Lets you browse the whole app without a Discord
 * account, e.g. on first run. Buyers with real credentials never see the
 * buttons, and this route refuses.
 */

const PRESETS: Record<
  string,
  { username: string; globalName: string; appRole: string }
> = {
  applicant: { username: "dev.applicant", globalName: "Dev Applicant", appRole: "none" },
  reviewer: { username: "dev.reviewer", globalName: "Dev Reviewer", appRole: "reviewer" },
  admin: { username: "dev.admin", globalName: "Dev Admin", appRole: "admin" },
  owner: { username: "dev.owner", globalName: "Dev Owner", appRole: "owner" },
};

export async function POST(req: NextRequest) {
  if (!isDevLoginEnabled()) {
    return NextResponse.json({ error: "Dev login is disabled." }, { status: 403 });
  }

  let presetKey = "applicant";
  try {
    const body = (await req.json()) as { preset?: string };
    if (body.preset && PRESETS[body.preset]) presetKey = body.preset;
  } catch {
    // default preset
  }
  const preset = PRESETS[presetKey];

  // Stable dev discordId per preset so drafts/history persist across logins.
  const discordId = `99900000000${String(Object.keys(PRESETS).indexOf(presetKey)).padStart(2, "0")}`;

  const user = await db.user.upsert({
    where: { discordId },
    update: { appRole: preset.appRole },
    create: {
      discordId,
      username: preset.username,
      globalName: preset.globalName,
      appRole: preset.appRole,
      roles: "[]",
    },
  });

  const token = randomUUID();
  await db.session.create({
    data: {
      sessionToken: token,
      userId: user.id,
      expires: new Date(Date.now() + 7 * 86_400_000),
    },
  });

  const res = NextResponse.json({ ok: true });
  // Same cookie name NextAuth uses for database sessions (http on localhost).
  res.cookies.set("next-auth.session-token", token, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    maxAge: 7 * 86_400,
  });
  return res;
}
