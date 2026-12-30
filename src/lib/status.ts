import type { ApplicationStatus } from "./enums";

/** Human vocabulary for application statuses, used by badges and filters. */
export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  interview: "Interview",
  info_requested: "Info requested",
  accepted: "Accepted",
  denied: "Denied",
};

/** Badge color classes per status — status is the product's structural motif. */
export const STATUS_BADGE_CLASS: Record<ApplicationStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-info/10 text-info border border-info/30",
  interview: "bg-warning/10 text-warning border border-warning/30",
  info_requested: "bg-warning/10 text-warning border border-warning/30",
  accepted: "bg-success/10 text-success border border-success/30",
  denied: "bg-destructive/10 text-destructive border border-destructive/30",
};

export const STATUS_DOT_CLASS: Record<ApplicationStatus, string> = {
  draft: "bg-muted-foreground",
  submitted: "bg-info",
  interview: "bg-warning",
  info_requested: "bg-warning",
  accepted: "bg-success",
  denied: "bg-destructive",
};

/** Reviewer action labels share one vocabulary with buttons and toasts. */
export const DECISION_LABEL = {
  accept: "Accepted",
  deny: "Denied",
  interview: "Marked as interview",
  info: "Info requested",
} as const;

export type DecisionKind = keyof typeof DECISION_LABEL;
