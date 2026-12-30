import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function FormsPage() {
  await requireRole("admin");

  const forms = await db.form.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { applications: true } }, fields: { select: { id: true } } },
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Forms</h1>
        <Link className={buttonVariants()} href="/dashboard/forms/new">
          New form
        </Link>
      </div>

      <div className="mt-6 divide-y overflow-hidden rounded-xl border bg-card">
        {forms.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium">No forms yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first application form to get started.
            </p>
          </div>
        ) : (
          forms.map((f) => (
            <Link
              key={f.id}
              href={`/dashboard/forms/${f.id}`}
              className="flex items-center justify-between gap-4 p-5 transition-colors hover:bg-secondary/60"
            >
              <div className="min-w-0">
                <p className="font-medium">{f.title}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {f.fields.length} fields, {f._count.applications} applications, created{" "}
                  {formatDate(f.createdAt)}
                </p>
              </div>
              <Badge dot={f.isOpen ? "bg-success" : "bg-muted-foreground"}>
                {f.isOpen ? "Open" : "Closed"}
              </Badge>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
