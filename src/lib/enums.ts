// Single source of truth for every "enum-like" string in the app.
// These live as String columns in the DB (SQLite has no native enums), so
// every read/write funnels through these maps + zod schemas for safety.

export const APP_ROLES = ["owner", "admin", "reviewer", "none"] as const;
export type AppRole = (typeof APP_ROLES)[number];

/** Privilege rank — higher wins. "none" is a plain applicant. */
export const ROLE_RANK: Record<AppRole, number> = {
  owner: 3,
  admin: 2,
  reviewer: 1,
  none: 0,
};

export function isStaff(role: AppRole): boolean {
  return ROLE_RANK[role] > 0;
}

export function atLeast(role: AppRole, min: AppRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[min];
}

export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "interview",
  "info_requested",
  "accepted",
  "denied",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export function isApplicationStatus(v: string): v is ApplicationStatus {
  return (APPLICATION_STATUSES as readonly string[]).includes(v);
}

/** Statuses the applicant actively "has open" against maxOpenApps limits. */
export const OPEN_STATUSES: ApplicationStatus[] = [
  "submitted",
  "interview",
  "info_requested",
];

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "number",
  "dropdown",
  "multiselect",
  "checkbox",
  "date",
  "discord_username",
  "minecraft_username",
  "yes_no",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export function isFieldType(v: string): v is FieldType {
  return (FIELD_TYPES as readonly string[]).includes(v);
}

/** Field types whose answer is a choice from `options`. */
export const CHOICE_TYPES: FieldType[] = ["dropdown", "multiselect"];

export const CONDITION_OPERATORS = ["equals", "not", "contains"] as const;
export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];

export const AUDIT_ACTIONS = [
  "application.submit",
  "application.accept",
  "application.deny",
  "application.interview",
  "application.info_request",
  "application.reopen",
  "application.note",
  "form.create",
  "form.update",
  "form.delete",
  "settings.update",
  "user.role_change",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
