import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { requireUser } from "@/lib/permissions";
import { ApplyWizard } from "./apply-wizard";
import { fieldRowToInput } from "@/lib/applications";
import { OPEN_STATUSES } from "@/lib/enums";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ApplyPage({
  params,
}: {
  params: { slug: string };
}) {
  const form = await db.form.findUnique({
    where: { slug: params.slug },
    include: { fields: { orderBy: { order: "asc" } } },
  });
  if (!form) notFound();

  const user = await getCurrentUser();

  const priorApps = user
    ? await db.application.findMany({
        where: { formId: form.id, userId: user.id },
        select: { status: true },
      })
    : [];

  const hasOpen = priorApps.some((a) =>
    (OPEN_STATUSES as string[]).includes(a.status)
  );

  return (
    <div className="mx-auto max-w-2xl">
      {form.bannerImage && (
        // Remote URL, fixed aspect, never raw HTML.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={form.bannerImage}
          alt=""
          className="mb-6 h-40 w-full rounded-xl border object-cover"
        />
      )}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{form.title}</h1>
          {form.description && (
            <p className="mt-2 text-muted-foreground">{form.description}</p>
          )}
        </div>
        <Badge dot={form.isOpen ? "bg-success" : "bg-destructive"}>
          {form.isOpen ? "Open" : "Closed"}
        </Badge>
      </div>

      <div className="mt-8">
        {!user ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p className="font-medium">Sign in to apply.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Applications are tied to your Discord account.
            </p>
            <Link className={buttonVariants({ className: "mt-4" })} href={`/login?callbackUrl=/apply/${form.slug}`}>
              Sign in with Discord
            </Link>
          </div>
        ) : hasOpen ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p className="font-medium">You already have an open application here.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              One at a time per form, check its status in &ldquo;My applications&rdquo;.
            </p>
            <Link className={buttonVariants({ variant: "outline", className: "mt-4" })} href="/my-applications">
              View my applications
            </Link>
          </div>
        ) : !form.isOpen ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p className="font-medium">This application is closed.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The team isn&apos;t accepting new applications right now.
            </p>
          </div>
        ) : (
          <ApplyWizard
            formId={form.id}
            fields={form.fields.map((f) =>
              fieldRowToInput(f as unknown as Parameters<typeof fieldRowToInput>[0])
            )}
          />
        )}
      </div>
    </div>
  );
}
