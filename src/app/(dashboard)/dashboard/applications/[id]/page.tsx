import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/permissions";
import { fieldRowToInput } from "@/lib/applications";
import { isFieldVisible } from "@/lib/validation";
import { STATUS_LABEL, STATUS_DOT_CLASS } from "@/lib/status";
import type { ApplicationStatus, AnswerValue } from "@/lib/types-import";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";
import { discordAvatarUrl, discordTag } from "@/lib/discord/api";
import { DecisionBar } from "./decision-bar";
import { CommentsSection } from "./comments-section";

export const dynamic = "force-dynamic";

export default async function ApplicationDetail({
  params,
}: {
  params: { id: string };
}) {
  await requireStaff();

  const app = await db.application.findUnique({
    where: { id: params.id },
    include: {
      form: { include: { fields: { orderBy: { order: "asc" } } } },
      user: true,
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { username: true, globalName: true, appRole: true } } },
      },
    },
  });
  if (!app || app.status === "draft") notFound();

  const status = app.status as ApplicationStatus;
  const fieldInputs = app.form.fields.map((f) =>
    fieldRowToInput(f as unknown as Parameters<typeof fieldRowToInput>[0])
  );
  const answers = JSON.parse(app.data) as Record<string, AnswerValue>;

  // Application history for this applicant (all forms).
  const history = await db.application.findMany({
    where: { userId: app.userId, status: { not: "draft" } },
    orderBy: { createdAt: "desc" },
    include: { form: { select: { title: true } } },
  });

  const visibleFields = fieldInputs.filter((f) => isFieldVisible(f, answers));
  const avatar = discordAvatarUrl(app.user.discordId, app.user.avatar);

  return (
    <div className="flex gap-8 max-lg:flex-col">
      {/* Answers column, the quiet typographic core. */}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Link
              href="/dashboard/applications"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Queue
            </Link>
            <h1 className="mt-2 text-xl font-semibold tracking-tight">
              {app.form.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Submitted {formatDateTime(app.submittedAt)}
            </p>
          </div>
          <Badge dot={STATUS_DOT_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
        </div>

        <div className="mt-6">
          {visibleFields.map((f) => {
            const v = answers[f.id!];
            return (
              <div key={f.id} className="answer-block">
                <p className="answer-label">{f.label}</p>
                <div className="answer-value">{formatAnswer(v, f.options ?? [])}</div>
              </div>
            );
          })}
        </div>

        {app.decisionReason && (
          <div className="mt-6 rounded-lg border bg-secondary/40 p-4">
            <p className="text-xs font-medium text-muted-foreground">
              Decision reason (sent to applicant)
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{app.decisionReason}</p>
          </div>
        )}

        <CommentsSection
          applicationId={app.id}
          initialComments={app.comments.map((c) => ({
            id: c.id,
            body: c.body,
            author: c.author.globalName ?? c.author.username,
            role: c.author.appRole,
            createdAt: c.createdAt.toISOString(),
          }))}
        />
      </div>

      {/* Applicant aside */}
      <aside className="w-72 shrink-0 max-lg:w-full">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-3">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="h-10 w-10 rounded-full" />
            ) : (
              // Initials fallback: a plain dark disc reads as "image failed to
              // load"; a letter reads as a deliberate placeholder.
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent/20 text-sm font-semibold text-accent">
                {(app.user.globalName ?? app.user.username ?? "?")
                  .charAt(0)
                  .toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{discordTag(app.user)}</p>
              <p className="truncate text-xs text-muted-foreground">
                @{app.user.username}
              </p>
            </div>
          </div>
          <p className="mt-3 font-mono text-xs text-muted-foreground">{app.user.discordId}</p>
        </div>

        <div className="mt-4 rounded-xl border bg-card p-5">
          <h2 className="text-sm font-medium">History</h2>
          <ul className="mt-3 space-y-2.5">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-muted-foreground">{h.form.title}</span>
                <Badge
                  dot={STATUS_DOT_CLASS[h.status as ApplicationStatus]}
                  className="shrink-0"
                >
                  {STATUS_LABEL[h.status as ApplicationStatus]}
                </Badge>
              </li>
            ))}
          </ul>
        </div>

        <DecisionBar applicationId={app.id} currentStatus={status} />
      </aside>
    </div>
  );
}

function formatAnswer(
  v: unknown,
  options: { value: string; label: string }[]
): string {
  if (v === null || v === undefined) return "";
  // Show option labels, not raw values ("Griefing / stealing", not "griefing").
  const labelFor = (x: string) => options.find((o) => o.value === x)?.label ?? x;
  if (Array.isArray(v)) return v.map(labelFor).join(", ");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v === "yes") return "Yes";
  if (v === "no") return "No";
  return labelFor(String(v));
}
