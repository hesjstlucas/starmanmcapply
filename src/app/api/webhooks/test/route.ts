import { NextRequest } from "next/server";
import { z } from "zod";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

const bodySchema = z.object({
  url: z.string().url().refine((u) => u.startsWith("https://"), "Must be https"),
});

export async function POST(req: NextRequest) {
  const staff = await getApiStaff("admin");
  if (!staff) return fail("Not allowed.", 403);

  const rl = rateLimit(`webhook-test:${staff.id}`, LIMITS.webhookTest.limit, LIMITS.webhookTest.windowMs);
  if (!rl.ok) return fail("Too many test pings — wait a minute.", 429);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("Provide a valid https webhook URL.");
  }

  try {
    const res = await fetch(body.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title: "Test notification",
            description: "Webhook is wired up correctly. This was a test.",
            color: 0x5865f2,
          },
        ],
      }),
    });
    if (!res.ok) return fail(`Discord responded ${res.status}.`, 502);
    return ok({ delivered: true });
  } catch {
    return fail("Could not reach Discord.", 502);
  }
}
