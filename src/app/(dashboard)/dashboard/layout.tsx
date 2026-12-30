import Link from "next/link";
import { requireStaff } from "@/lib/permissions";
import { getSiteSettings } from "@/lib/settings";
import { ThemeToggle } from "@/components/theme-toggle";
import { LogoutButton } from "@/components/logout-button";
import { RoleBadge } from "@/components/role-badge";
import {
  ClipboardList,
  FileText,
  Settings,
  ScrollText,
  LayoutDashboard,
} from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireStaff();
  const site = await getSiteSettings();

  const nav = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard, show: true },
    { href: "/dashboard/applications", label: "Applications", icon: ClipboardList, show: true },
    { href: "/dashboard/forms", label: "Forms", icon: FileText, show: user.appRole === "owner" || user.appRole === "admin" },
    { href: "/dashboard/settings", label: "Settings", icon: Settings, show: user.appRole === "owner" },
    { href: "/dashboard/audit", label: "Audit log", icon: ScrollText, show: user.appRole === "owner" || user.appRole === "admin" },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-56 flex-col border-r bg-card max-md:hidden">
        <div className="flex h-14 items-center gap-2 border-b px-4 font-medium">
          <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
          <Link href="/">{site.siteName}</Link>
        </div>
        <nav className="flex-1 space-y-0.5 p-3">
          {nav
            .filter((n) => n.show)
            .map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <n.icon className="h-4 w-4" />
                {n.label}
              </Link>
            ))}
        </nav>
        <div className="border-t p-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2">
              <RoleBadge role={user.appRole} />
              <span className="truncate text-sm">{user.globalName ?? user.username}</span>
            </div>
            <div className="flex shrink-0 items-center">
              <ThemeToggle />
              <LogoutButton />
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b bg-card px-4 md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2 font-medium">
          <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
          {site.siteName}
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto">
          {nav
            .filter((n) => n.show)
            .map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label={n.label}
              >
                <n.icon className="h-4 w-4" />
              </Link>
            ))}
          <ThemeToggle />
        </nav>
      </div>

      <main className="min-w-0 flex-1 pl-56 pt-14 max-md:pl-0">
        <div className="mx-auto max-w-[1100px] px-4 pb-16 pt-6 sm:px-6">{children}</div>
      </main>
    </div>
  );
}
