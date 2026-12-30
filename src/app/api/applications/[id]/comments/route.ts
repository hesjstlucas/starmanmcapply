import { NextRequest } from "next/server";
import { z } from "zod";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

const bodySchema = z.object({ body: z.string().min(1).max(4000) });

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const staff = await getApiStaff("reviewer");
  if (!staff) return fail("Not allowed.", 403);

  const rl = rateLimit(`comment:${staff.id}`, LIMITS.comment.limit, LIMITS.comment.windowMs);
  if (!rl.ok) return fail("Slow down a moment.", 429);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("Comment can't be empty.");
  }

  const app = await db.application.findUnique({
    where: { id: params.id },
    select: { id: true },
  });
  if (!app) return fail("Application not found.", 404);

  const comment = await db.comment.create({
    data: {
      applicationId: app.id,
      authorId: staff.id,
      // Stored as plain text; rendered via React text nodes, never raw HTML.
      body: body.body,
    },
    include: { author: { select: { username: true, globalName: true } } },
  });

  await audit(db, {
    actorId: staff.id,
    action: "application.note",
    targetType: "application",
    targetId: app.id,
    meta: { commentId: comment.id },
  });

  return ok({ comment });
}
