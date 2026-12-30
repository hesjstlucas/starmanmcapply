import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { OPEN_STATUSES } from "@/lib/enums";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { STATUS_LABEL, STATUS_DOT_CLASS } from "@/lib/status";
import type { ApplicationStatus } from "@/lib/enums";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { error?: string };
}) {
  const user = await requireStaff();

  const [openCount, acceptedCount, recent, ownerExists] = await Promise.all([
    db.application.count({ where: { status: { in: OPEN_STATUSES } } }),
    db.application.count({ where: { status: "accepted" } }),
    db.application.findMany({
      where: { status: { not: "draft" } },
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: {
        form: { select: { title: true } },
        user: { select: { username: true, globalName: true } },
      },
    }),
    db.user.findFirst({ where: { appRole: "owner" } }),
  ]);

  const stats = [
    { label: "Awaiting review", value: openCount },
    { label: "Accepted all-time", value: acceptedCount },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome back, {user.globalName ?? user.username}
      </h1>

      {searchParams.error === "forbidden" && (
        <div className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          You don&apos;t have access to that page.
        </div>
      )}

      {!ownerExists && (
        <div className="mt-4 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          No owner account exists yet. The first person to sign in becomes Owner —
          that should be you. Set <code className="font-mono text-xs">OWNER_DISCORD_ID</code> in
          .env to pin it.
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-4">
            <p className="text-3xl font-semibold tabular-nums">{s.value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-medium">Latest activity</h2>
        <Link className={buttonVariants({ variant: "outline", size: "sm" })} href="/dashboard/applications">
          Open queue
        </Link>
      </div>

      <div className="mt-3 divide-y overflow-hidden rounded-xl border bg-card">
        {recent.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            No applications yet. Share the form link to get the first ones.
          </p>
        ) : (
          recent.map((a) => {
            const status = a.status as ApplicationStatus;
            return (
              <Link
                key={a.id}
                href={`/dashboard/applications/${a.id}`}
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-secondary/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.user.globalName ?? a.user.username}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {a.form.title}, {formatDateTime(a.updatedAt)}
                  </p>
                </div>
                <Badge dot={STATUS_DOT_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
