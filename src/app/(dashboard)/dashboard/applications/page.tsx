import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@/lib/enums";
import { STATUS_LABEL, STATUS_DOT_CLASS } from "@/lib/status";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface Filters {
  status?: string;
  formId?: string;
  q?: string;
}

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Filters;
}) {
  await requireStaff();

  const status =
    searchParams.status && (APPLICATION_STATUSES as readonly string[]).includes(searchParams.status)
      ? (searchParams.status as ApplicationStatus)
      : undefined;

  const where = {
    status: status ?? { not: "draft" },
    formId: searchParams.formId || undefined,
    ...(searchParams.q
      ? {
          OR: [
            { data: { contains: searchParams.q } },
            { user: { username: { contains: searchParams.q } } },
          ],
        }
      : {}),
  };

  const [forms, apps] = await Promise.all([
    db.form.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
    db.application.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        form: { select: { title: true } },
        user: { select: { username: true, globalName: true } },
      },
    }),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>

      <form className="mt-6 flex flex-wrap items-center gap-2" action="/dashboard/applications">
        <input
          type="search"
          name="q"
          defaultValue={searchParams.q}
          placeholder="Search answers or username…"
          className="h-9 w-full max-w-xs rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <select
          name="status"
          defaultValue={searchParams.status ?? ""}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        >
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.filter((s) => s !== "draft").map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select
          name="formId"
          defaultValue={searchParams.formId ?? ""}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        >
          <option value="">All forms</option>
          {forms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Filter
        </button>
      </form>

      <div className="mt-4 divide-y overflow-hidden rounded-xl border bg-card">
        {apps.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">
            Nothing matches these filters.
          </p>
        ) : (
          apps.map((a) => {
            const s = a.status as ApplicationStatus;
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
                <Badge dot={STATUS_DOT_CLASS[s]}>{STATUS_LABEL[s]}</Badge>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
