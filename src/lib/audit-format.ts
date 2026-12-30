import type { AuditAction } from "./enums";

/**
 * Turns audit rows into plain sentences. The dashboard should read like a
 * story ("Alex denied a Moderator Application"), not like a database dump.
 */

const ACTION_VERB: Record<AuditAction, string> = {
  "application.submit": "submitted",
  "application.accept": "accepted",
  "application.deny": "denied",
  "application.interview": "marked as interview",
  "application.info_request": "requested more info on",
  "application.reopen": "reopened",
  "application.note": "added a note",
  "form.create": "created form",
  "form.update": "updated form",
  "form.delete": "deleted form",
  "settings.update": "updated settings",
  "user.role_change": "changed role of",
};

export function auditVerb(action: string): string {
  return ACTION_VERB[action as AuditAction] ?? action;
}

/** Short human words for what a status transition means. */
const STATUS_WORD: Record<string, string> = {
  submitted: "submitted",
  accepted: "accepted",
  denied: "denied",
  interview: "interview",
  info_requested: "info requested",
};

export function statusWord(status: string): string {
  return STATUS_WORD[status] ?? status;
}

interface ParsedMeta {
  formTitle?: string;
  applicant?: string;
  from?: string;
  to?: string;
  reason?: string;
}

export function parseMeta(meta: string): ParsedMeta {
  try {
    return JSON.parse(meta) as ParsedMeta;
  } catch {
    return {};
  }
}
