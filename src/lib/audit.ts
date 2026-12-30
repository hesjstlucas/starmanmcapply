import { db } from "./db";
import type { AuditAction } from "./enums";

/**
 * Audit trail. Written inside the same transaction as the mutation it
 * describes, so the log can never disagree with the data.
 */
export async function audit(
  tx: PrismaLike,
  input: {
    actorId: string | null;
    action: AuditAction;
    targetType: string;
    targetId?: string | null;
    meta?: Record<string, unknown>;
  }
) {
  await tx.auditLog.create({
    data: {
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      meta: JSON.stringify(input.meta ?? {}),
    },
  });
}

// Structural type so audit() works with both `db` and transaction clients
// without importing Prisma namespace everywhere.
interface PrismaLike {
  auditLog: {
    create: (args: {
      data: {
        actorId: string | null;
        action: string;
        targetType: string;
        targetId: string | null;
        meta: string;
      };
    }) => Promise<unknown>;
  };
}
