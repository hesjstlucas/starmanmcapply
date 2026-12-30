import Link from "next/link";
import { db } from "@/lib/db";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [site, user] = await Promise.all([getSiteSettings(), getCurrentUser()]);

  const forms = await db.form.findMany({
    where: { isOpen: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      bannerImage: true,
      cooldownDays: true,
      _count: {
        select: {
          fields: true,
          applications: {
            where: { status: { in: ["submitted", "interview", "info_requested"] } },
          },
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-3xl">      <section className="py-10 text-left">
        <h1 className="text-4xl font-semibold tracking-tight">
          {site.siteName} is recruiting.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Pick an application below. You sign in with Discord, fill out the
          form, and hear back right here.
        </p>
        {user && (
          <div className="mt-5">
            <Link
              className={buttonVariants({ variant: "outline", size: "sm" })}
              href="/my-applications"
            >
              View my applications
            </Link>
          </div>
        )}
      </section>

      <section aria-label="Open applications" className="pb-16">
        <h2 className="text-sm font-medium text-muted-foreground">
          Open applications
        </h2>
        <div className="mt-3 divide-y overflow-hidden rounded-xl border bg-card">
          {forms.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-medium">Nothing is open right now.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Check back soon, new applications get posted here.
              </p>
            </div>
          ) : (
            forms.map((form) => (
              <Link
                key={form.id}
                href={`/apply/${form.slug}`}
                className="block p-5 transition-colors hover:bg-secondary/60"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium">{form.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {form.description || "No description provided."}
                    </p>
                  </div>
                  <Badge className="shrink-0" dot="bg-success">
                    Open
                  </Badge>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {form._count.fields} questions to answer
                  {form.cooldownDays > 0
                    ? `, ${form.cooldownDays} days before reapplying after a denial`
                    : ""}
                </p>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
