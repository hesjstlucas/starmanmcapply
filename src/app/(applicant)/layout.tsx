import Link from "next/link";
import { getSiteSettings } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/enums";
import { buttonVariants } from "@/components/ui/button-variants";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";

export default async function ApplicantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [site, user] = await Promise.all([getSiteSettings(), getCurrentUser()]);

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-medium">
            {/* The accent dot doubles as the logo mark, no hardcoded brand. */}
            <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
            {site.siteName}
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {user ? (
              <>
                {isStaff(user.appRole) && (
                  <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/dashboard">
                    Dashboard
                  </Link>
                )}
                <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/my-applications">
                  My applications
                </Link>
                <LogoutButton />
              </>
            ) : (
              <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/login">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">{children}</main>
    </div>
  );
}
