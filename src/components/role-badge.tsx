import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/enums";

const ROLE_CLASS: Record<AppRole, string> = {
  owner: "bg-accent/10 text-accent border border-accent/30",
  admin: "bg-info/10 text-info border border-info/30",
  reviewer: "bg-success/10 text-success border border-success/30",
  none: "bg-muted text-muted-foreground border",
};

const ROLE_LABEL: Record<AppRole, string> = {
  owner: "Owner",
  admin: "Admin",
  reviewer: "Reviewer",
  none: "Member",
};

export function RoleBadge({ role, className }: { role: AppRole; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
        ROLE_CLASS[role],
        className
      )}
    >
      {ROLE_LABEL[role]}
    </span>
  );
}
