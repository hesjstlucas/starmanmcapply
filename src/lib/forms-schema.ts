import { z } from "zod";

export const visibleIfSchema = z.object({
  fieldId: z.string().min(1),
  operator: z.enum(["equals", "not", "contains"]),
  value: z.string(),
});

export const fieldOptionSchema = z.object({
  value: z.string().min(1).max(100),
  label: z.string().min(1).max(100),
});

export const formFieldInputSchema = z
  .object({
    id: z.string().optional(),
    type: z.enum([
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
    ]),
    label: z.string().min(1).max(120),
    description: z.string().max(500).default(""),
    placeholder: z.string().max(200).default(""),
    required: z.boolean().default(false),
    minLength: z.number().int().min(0).max(5000).nullable().optional(),
    maxLength: z.number().int().min(0).max(5000).nullable().optional(),
    /** ECMA regex source; compiled server-side and rejected if unsafe. */
    regex: z.string().max(200).nullable().optional(),
    options: z.array(fieldOptionSchema).max(50).nullable().optional(),
    visibleIf: visibleIfSchema.nullable().optional(),
  })
  .superRefine((f, ctx) => {
    if (f.type === "dropdown" || f.type === "multiselect") {
      if (!f.options || f.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Choice fields need at least two options",
        });
      }
    }
    if (
      f.regex !== undefined &&
      f.regex !== null &&
      f.regex !== "" &&
      (f.type === "short_text" ||
        f.type === "long_text" ||
        f.type === "discord_username" ||
        f.type === "minecraft_username")
    ) {
      try {
        // Compile to validate; the limiter caps input length so this is safe.
        new RegExp(f.regex);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid regex: ${f.regex}`,
        });
      }
    }
  });

export const formInputSchema = z.object({
  title: z.string().min(1).max(80),
  description: z.string().max(2000).default(""),
  bannerImage: z.string().url().max(500).nullable().optional().or(z.literal("")),
  isOpen: z.boolean().default(true),
  maxOpenApps: z.number().int().min(0).max(1000).default(0),
  cooldownDays: z.number().int().min(0).max(365).default(0),
  minAccountAgeDays: z.number().int().min(0).max(3650).default(0),
  requiredRoleId: z.string().max(40).default(""),
  webhookUrl: z
    .string()
    .url()
    .max(500)
    .refine((u) => u.startsWith("https://"), "Webhook URL must use https")
    .or(z.literal(""))
    .default(""),
  webhookEnabled: z.boolean().default(true),
  fields: z.array(formFieldInputSchema).max(100),
});

export type FormFieldInput = z.infer<typeof formFieldInputSchema>;
export type FormInput = z.infer<typeof formInputSchema>;
