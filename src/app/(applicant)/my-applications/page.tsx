import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_DOT_CLASS } from "@/lib/status";
import type { ApplicationStatus } from "@/lib/enums";
import { formatDate } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button-variants";
import { LoginPrompt } from "./login-prompt";

export const dynamic = "force-dynamic";

export default async function MyApplicationsPage() {
  const user = await getCurrentUser();
  if (!user) return <LoginPrompt />;

  const apps = await db.application.findMany({
    where: { userId: user.id, status: { not: "draft" } },
    orderBy: { updatedAt: "desc" },
    include: { form: { select: { title: true, slug: true } } },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">My applications</h1>
      <p className="mt-2 text-muted-foreground">
        Every application you&apos;ve sent, with the team&apos;s feedback.
      </p>

      <div className="mt-8 space-y-3">
        {apps.length === 0 ? (
          <div className="rounded-xl border bg-card p-10 text-center">
            <p className="font-medium">No applications yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Open applications are listed on the home page.
            </p>
            <Link className={buttonVariants({ variant: "outline", className: "mt-4" })} href="/">
              Browse applications
            </Link>
          </div>
        ) : (
          apps.map((app) => {
            const status = app.status as ApplicationStatus;
            return (
              <div key={app.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium">{app.form.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Submitted {formatDate(app.submittedAt)}
                    </p>
                  </div>
                  <Badge dot={STATUS_DOT_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
                </div>
                {app.decisionReason && (
                  <div className="mt-3 rounded-lg bg-secondary/60 p-3">
                    <p className="text-xs font-medium text-muted-foreground">
                      Feedback from the team
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">
                      {app.decisionReason}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
