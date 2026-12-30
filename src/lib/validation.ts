import { z } from "zod";
import type { FormFieldInput } from "./forms-schema";
import { CHOICE_TYPES } from "./enums";

/**
 * Builds the zod schema for a form's answers from its field definitions.
 * Shared by the client wizard (live validation) and the submit API (source of
 * truth), so client and server can never disagree on the rules.
 */

// Every answer arrives from the wizard as string | string[] | boolean, so each
// type's schema preprocesses to its real shape before validating.
const baseByType: Record<string, z.ZodTypeAny> = {
  short_text: z.string(),
  long_text: z.string(),
  number: z.preprocess((v) => {
    if (v === "" || v === null || v === undefined) return "";
    const n = Number(v);
    return Number.isNaN(n) ? v : n;
  }, z.union([z.number(), z.literal("")])),
  dropdown: z.string(),
  multiselect: z.array(z.string()),
  checkbox: z.boolean(),
  yes_no: z.preprocess(
    (v) => (typeof v === "boolean" ? (v ? "yes" : "no") : v),
    z.string()
  ),
  date: z.string(), // yyyy-mm-dd (HTML date input)
  discord_username: z.string(),
  minecraft_username: z.string(),
};

export type AnswerValue = string | string[] | boolean | number | null;

/**
 * @param values raw answers keyed by field id
 * @param coerceHidden when true, hidden-field values are stripped before
 *   validation — the server uses this so hiding a field cannot bypass rules.
 */
export function buildFormSchema(
  fields: FormFieldInput[],
  options: { coerceHidden: boolean }
) {
  const fieldMap = new Map(fields.map((f) => [f.id ?? "", f]));

  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const id = field.id!;
    const base = baseByType[field.type] ?? z.string();

    let checker: z.ZodTypeAny = base;

    if (field.type === "dropdown" || field.type === "multiselect") {
      const allowed = (field.options ?? []).map((o) => o.value);
      checker = base.superRefine((val, ctx) => {
        const selected = Array.isArray(val) ? val : [val];
        for (const s of selected) {
          if (!allowed.includes(s)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Invalid selection",
            });
            return;
          }
        }
      });
    }

    if (
      field.type === "short_text" ||
      field.type === "long_text" ||
      field.type === "discord_username" ||
      field.type === "minecraft_username"
    ) {
      checker = (checker as z.ZodString).superRefine((val, ctx) => {
        if (typeof val !== "string") return;
        if (field.minLength && val.length < field.minLength) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_small,
            minimum: field.minLength,
            type: "string",
            inclusive: true,
            message: `Must be at least ${field.minLength} characters`,
          });
        }
        if (field.maxLength && val.length > field.maxLength) {
          ctx.addIssue({
            code: z.ZodIssueCode.too_big,
            maximum: field.maxLength,
            type: "string",
            inclusive: true,
            message: `Must be at most ${field.maxLength} characters`,
          });
        }
        if (field.regex) {
          try {
            if (!new RegExp(field.regex).test(val)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Doesn't match the required format",
              });
            }
          } catch {
            // Invalid regex in the form definition — skip rather than 500.
          }
        }
      });
    }

    if (field.type === "number") {
      checker = checker.superRefine((val, ctx) => {
        if (typeof val !== "number") return;
        if (field.minLength !== null && field.minLength !== undefined && val < field.minLength) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Minimum is ${field.minLength}`,
          });
        }
        if (field.maxLength !== null && field.maxLength !== undefined && val > field.maxLength) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Maximum is ${field.maxLength}`,
          });
        }
      });
    }

    shape[id] = field.required ? checker : checker.optional();
  }

  const dynamic = z.object(shape).superRefine((all, ctx) => {
    // Required = required-when-visible. Hidden fields are stripped so their
    // (possibly stale) values can't satisfy or bypass validation.
    for (const field of fields) {
      const id = field.id!;
      const visible = isFieldVisible(field, all as Record<string, AnswerValue>);
      if (!visible && options.coerceHidden) {
        delete (all as Record<string, unknown>)[id];
        continue;
      }
      if (field.required && visible) {
        const v = (all as Record<string, AnswerValue>)[id];
        const empty =
          v === undefined ||
          v === null ||
          v === "" ||
          (Array.isArray(v) && v.length === 0) ||
          v === false;
        if (empty) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [id],
            message: "This answer is required",
          });
        }
      }
    }
  });

  return { schema: dynamic, fieldMap, choiceTypes: CHOICE_TYPES };
}

export function isFieldVisible(
  field: Pick<FormFieldInput, "visibleIf">,
  values: Record<string, AnswerValue>
): boolean {
  if (!field.visibleIf) return true;
  const { fieldId, operator, value } = field.visibleIf;
  const actual = values[fieldId];
  switch (operator) {
    case "equals":
      return String(actual ?? "") === value;
    case "not":
      return String(actual ?? "") !== value;
    case "contains":
      return Array.isArray(actual)
        ? actual.includes(value)
        : String(actual ?? "").includes(value);
    default:
      return true;
  }
}

/** Normalize answers for storage: optional-and-empty becomes null. */
export function normalizeAnswers(
  fields: FormFieldInput[],
  values: Record<string, AnswerValue>
): Record<string, AnswerValue> {
  const out: Record<string, AnswerValue> = {};
  for (const f of fields) {
    const id = f.id!;
    const v = values[id];
    if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) {
      out[id] = null;
    } else {
      out[id] = v;
    }
  }
  return out;
}
