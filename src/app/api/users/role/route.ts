import { NextRequest } from "next/server";
import { z } from "zod";
import { getApiStaff } from "@/lib/permissions";
import { ok, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { APP_ROLES, type AppRole } from "@/lib/enums";

const bodySchema = z.object({
  userId: z.string().min(1),
  appRole: z.enum(APP_ROLES as unknown as [AppRole, ...AppRole[]]),
});

export async function POST(req: NextRequest) {
  const staff = await getApiStaff("owner");
  if (!staff) return fail("Only the owner can change roles.", 403);

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return fail("Invalid role payload.");
  }

  const target = await db.user.findUnique({ where: { id: body.userId } });
  if (!target) return fail("User not found.", 404);

  // Safety: the last owner can't demote themselves out of existence.
  if (target.appRole === "owner" && body.appRole !== "owner") {
    const owners = await db.user.count({ where: { appRole: "owner" } });
    if (owners <= 1) return fail("Promote another owner first.");
  }

  await db.user.update({
    where: { id: target.id },
    data: { appRole: body.appRole },
  });

  await audit(db, {
    actorId: staff.id,
    action: "user.role_change",
    targetType: "user",
    targetId: target.id,
    meta: { from: target.appRole, to: body.appRole, username: target.username },
  });

  return ok({ appRole: body.appRole });
}
