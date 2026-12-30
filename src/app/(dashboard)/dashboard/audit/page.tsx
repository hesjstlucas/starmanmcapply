import { db } from "@/lib/db";
import { requireRole } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { auditVerb, parseMeta, statusWord } from "@/lib/audit-format";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  await requireRole("admin");

  const logs = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { username: true, globalName: true } } },
  });

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="mt-2 text-muted-foreground">
        Every action, with actor, target and timestamp.
      </p>

      <div className="mt-6 divide-y overflow-hidden rounded-xl border bg-card">
        {logs.length === 0 ? (
          <p className="p-8 text-center font-sans text-sm text-muted-foreground">
            Nothing logged yet.
          </p>
        ) : (
          logs.map((l) => {
            const meta = parseMeta(l.meta);
            // Sentence view: "Alex denied a Moderator Application".
            // Raw IDs stay in the title attribute for staff who need them.
            const detail = [
              meta.formTitle,
              meta.applicant ? `applicant ${meta.applicant}` : null,
              meta.from && meta.to
                ? `${statusWord(meta.from)} to ${statusWord(meta.to)}`
                : null,
              meta.reason ? `reason: ${meta.reason}` : null,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <div
                key={l.id}
                title={l.targetId ? `${l.targetType} ${l.targetId}` : undefined}
                className="p-4"
              >
                <p className="font-sans text-sm">
                  <span className="text-muted-foreground">{formatDateTime(l.createdAt)}</span>
                  <span className="mx-2 text-border">|</span>
                  <span className="font-medium">{l.actor?.globalName ?? l.actor?.username ?? "System"}</span>
                  {" "}
                  <span>{auditVerb(l.action)}</span>
                  {meta.formTitle ? (
                    <span>
                      {" "}
                      <span className="text-accent">{meta.formTitle}</span>
                    </span>
                  ) : null}
                </p>
                {detail ? (
                  <p className="mt-1 font-sans text-xs text-muted-foreground">{detail}</p>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
