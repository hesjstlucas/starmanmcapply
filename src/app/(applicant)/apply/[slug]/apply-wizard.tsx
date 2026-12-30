"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import type { FormFieldInput } from "@/lib/forms-schema";
import { isFieldVisible, type AnswerValue } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, MultiSelect } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const AUTOSAVE_MS = 1500;

/**
 * The wizard groups visible fields into pages of three and validates one page
 * at a time. Answers autosave to localStorage immediately and to the server
 * (as a draft) on a debounce, so a crashed tab loses nothing.
 */
export function ApplyWizard({
  formId,
  fields,
}: {
  formId: string;
  fields: FormFieldInput[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [answers, setAnswers] = React.useState<Record<string, AnswerValue>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [page, setPage] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);

  const storageKey = `apply:${formId}`;

  // Hydrate from localStorage once.
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setAnswers(JSON.parse(raw));
    } catch {
      // corrupt draft, start clean
    }
    setLoaded(true);
  }, [storageKey]);

  // Persist to localStorage on every change.
  React.useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      // quota/private mode, in-memory only
    }
  }, [answers, loaded, storageKey]);

  // Debounced server draft.
  React.useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      fetch("/api/applications/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId, answers }),
      }).catch(() => undefined);
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [answers, loaded, formId]);

  const visible = fields.filter((f) => isFieldVisible(f, answers));
  const reviewIndex = pageCount(fields.length);
  const isReview = page === reviewIndex;
  const pagesTotal = reviewIndex + 1;
  const progress = Math.round(((page + (isReview ? 1 : 0)) / pagesTotal) * 100);

  const pages: FormFieldInput[][] = React.useMemo(() => {
    const chunks: FormFieldInput[][] = [];
    for (let i = 0; i < visible.length; i += 3) chunks.push(visible.slice(i, i + 3));
    return chunks;
  }, [visible]);

  const currentPage = pages[page] ?? [];

  function validatePage(list: FormFieldInput[]): Record<string, string> {
    const errs: Record<string, string> = {};
    for (const f of list) {
      const v = answers[f.id!];
      const empty =
        v === undefined ||
        v === null ||
        v === "" ||
        (Array.isArray(v) && v.length === 0) ||
        (f.type === "checkbox" && v === false && f.required);
      if (f.required && empty) {
        errs[f.id!] = "This answer is required";
        continue;
      }
      if (typeof v === "string" && v) {
        if (f.minLength && v.length < f.minLength)
          errs[f.id!] = `At least ${f.minLength} characters`;
        else if (f.maxLength && v.length > f.maxLength)
          errs[f.id!] = `At most ${f.maxLength} characters`;
        else if (f.regex) {
          try {
            if (!new RegExp(f.regex).test(v)) errs[f.id!] = "Wrong format";
          } catch {
            // invalid regex in form definition, skip
          }
        }
      }
    }
    return errs;
  }

  function next() {
    const errs = validatePage(currentPage);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setPage((p) => Math.min(p + 1, pagesTotal - 1));
  }

  async function submit() {
    // Final validation across every visible field.
    const errs = validatePage(visible);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast({
        title: "Some answers need attention",
        description: "Fix the highlighted fields, then submit again.",
        variant: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/applications/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId, answers }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Couldn't submit", description: json.error, variant: "error" });
        return;
      }
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      toast({ title: "Application submitted", variant: "success" });
      router.push("/my-applications");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {isReview ? "Review" : `Step ${page + 1} of ${pagesTotal - 1}`}
          </span>
          <span>
            {progress}%
            {loaded && Object.keys(answers).length > 0 && !isReview && (
              <span className="ml-2 text-success">saved</span>
            )}
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2 h-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {isReview ? (
        <div className="rounded-xl border bg-card p-6">
          <h2 className="font-semibold">Review your answers</h2>
          <dl className="mt-4 divide-y">
            {visible.map((f) => (
              <div key={f.id} className="py-3">
                <dt className="text-sm text-muted-foreground">{f.label}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">
                  {formatAnswer(answers[f.id!])}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="space-y-6">
          {currentPage.map((f) => (
            <FieldInput
              key={f.id}
              field={f}
              value={answers[f.id!]}
              error={errors[f.id!]}
              onChange={(v) => {
                setAnswers((prev) => ({ ...prev, [f.id!]: v }));
                setErrors((prev) => {
                  if (!prev[f.id!]) return prev;
                  const { [f.id!]: _, ...rest } = prev;
                  return rest;
                });
              }}
            />
          ))}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0 || submitting}
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </Button>
        {isReview ? (
          <Button onClick={submit} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Submit application
          </Button>
        ) : (
          <Button onClick={next}>
            Continue <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

function pageCount(fieldCount: number): number {
  return Math.max(1, Math.ceil(fieldCount / 3));
}

function formatAnswer(v: AnswerValue): string {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v === "yes") return "Yes";
  if (v === "no") return "No";
  return String(v);
}

function FieldInput({
  field,
  value,
  error,
  onChange,
}: {
  field: FormFieldInput;
  value: AnswerValue;
  error?: string;
  onChange: (v: AnswerValue) => void;
}) {
  const id = field.id!;
  const errId = `${id}-err`;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {field.label}
          {field.required && <span className="ml-1 text-destructive">*</span>}
        </Label>
      </div>
      {field.description && (
        <p className="mb-2 text-sm text-muted-foreground">{field.description}</p>
      )}

      {field.type === "short_text" && (
        <Input
          id={id}
          value={(value as string) ?? ""}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
        />
      )}
      {field.type === "long_text" && (
        <Textarea
          id={id}
          rows={5}
          value={(value as string) ?? ""}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
        />
      )}
      {field.type === "number" && (
        <Input
          id={id}
          type="number"
          value={(value as string) ?? ""}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
        />
      )}
      {field.type === "dropdown" && (
        <Select
          id={id}
          options={field.options ?? []}
          value={(value as string) ?? ""}
          onChange={onChange}
          placeholder={field.placeholder || "Select…"}
        />
      )}
      {field.type === "multiselect" && (
        <MultiSelect
          options={field.options ?? []}
          value={Array.isArray(value) ? value : []}
          onChange={onChange}
        />
      )}
      {field.type === "checkbox" && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            id={id}
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
          />
          {field.placeholder || "Yes"}
        </label>
      )}
      {field.type === "yes_no" && (
        <div className="flex gap-2">
          {/* Stored as "yes"/"no" strings so conditional visibility rules
              written against "yes" work identically on client and server. */}
          {["yes", "no"].map((val) => (
            <Button
              key={val}
              type="button"
              variant={value === val ? "default" : "outline"}
              size="sm"
              onClick={() => onChange(val)}
            >
              {val === "yes" ? "Yes" : "No"}
            </Button>
          ))}
        </div>
      )}
      {field.type === "date" && (
        <Input
          id={id}
          type="date"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
        />
      )}
      {(field.type === "discord_username" || field.type === "minecraft_username") && (
        <Input
          id={id}
          value={(value as string) ?? ""}
          placeholder={
            field.placeholder ||
            (field.type === "minecraft_username" ? "e.g. Herobrine" : undefined)
          }
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
        />
      )}

      {error && (
        <p id={errId} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
