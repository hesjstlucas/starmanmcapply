"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { FIELD_TYPES } from "@/lib/enums";

const TYPE_LABEL: Record<string, string> = {
  short_text: "Short text",
  long_text: "Long text",
  number: "Number",
  dropdown: "Dropdown",
  multiselect: "Multi-select",
  checkbox: "Checkbox",
  date: "Date",
  discord_username: "Discord username",
  minecraft_username: "Minecraft username",
  yes_no: "Yes / no",
};

const CHOICE_TYPES = ["dropdown", "multiselect"];
const TEXTY_TYPES = ["short_text", "long_text", "discord_username", "minecraft_username"];

export interface BuilderField {
  id?: string;
  type: string;
  label: string;
  description: string;
  placeholder: string;
  required: boolean;
  minLength: number | null;
  maxLength: number | null;
  regex: string | null;
  options: { value: string; label: string }[] | null;
  visibleIf: { fieldId: string; operator: string; value: string } | null;
}

export interface BuilderForm {
  title: string;
  description: string;
  bannerImage: string;
  isOpen: boolean;
  maxOpenApps: number;
  cooldownDays: number;
  minAccountAgeDays: number;
  requiredRoleId: string;
  webhookUrl: string;
  webhookEnabled: boolean;
  fields: BuilderField[];
}

const EMPTY_FIELD = (): BuilderField => ({
  type: "short_text",
  label: "",
  description: "",
  placeholder: "",
  required: false,
  minLength: null,
  maxLength: null,
  regex: null,
  options: null,
  visibleIf: null,
});

export function FormBuilder({
  mode,
  formId,
  initial,
}: {
  mode: "new" | "edit";
  formId?: string;
  initial?: BuilderForm;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [saving, setSaving] = React.useState(false);
  const [testOpen, setTestOpen] = React.useState(false);

  const [form, setForm] = React.useState<BuilderForm>(
    initial ?? {
      title: "",
      description: "",
      bannerImage: "",
      isOpen: true,
      maxOpenApps: 0,
      cooldownDays: 0,
      minAccountAgeDays: 0,
      requiredRoleId: "",
      webhookUrl: "",
      webhookEnabled: true,
      fields: [EMPTY_FIELD()],
    }
  );

  function patchForm(p: Partial<BuilderForm>) {
    setForm((prev) => ({ ...prev, ...p }));
  }
  function patchField(i: number, p: Partial<BuilderField>) {
    setForm((prev) => {
      const fields = [...prev.fields];
      fields[i] = { ...fields[i], ...p };
      return { ...prev, fields };
    });
  }

  async function save() {
    if (!form.title.trim()) {
      toast({ title: "Give the form a title first", variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(mode === "new" ? "/api/forms" : `/api/forms/${formId}`, {
        method: mode === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          bannerImage: form.bannerImage || null,
          fields: form.fields.map((f) => ({
            ...f,
            label: f.label.trim() || "Untitled field",
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Couldn't save form", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Form saved", variant: "success" });
      router.push("/dashboard/forms");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function testWebhook(url: string) {
    const res = await fetch("/api/webhooks/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const json = await res.json();
    if (res.ok) {
      toast({ title: "Test sent, check Discord", variant: "success" });
    } else {
      toast({ title: "Test failed", description: json.error, variant: "error" });
    }
  }

  return (
    <div className="space-y-8">
      {/* Form settings */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Details</h2>
        <div className="mt-4 grid gap-4">
          <div>
            <Label htmlFor="f-title">Title</Label>
            <Input
              id="f-title"
              className="mt-1.5"
              value={form.title}
              onChange={(e) => patchForm({ title: e.target.value })}
              placeholder="Moderator Application"
            />
          </div>
          <div>
            <Label htmlFor="f-desc">Description</Label>
            <Textarea
              id="f-desc"
              className="mt-1.5"
              rows={3}
              value={form.description}
              onChange={(e) => patchForm({ description: e.target.value })}
              placeholder="Shown on the home page under the title."
            />
          </div>
          <div>
            <Label htmlFor="f-banner">Banner image URL (optional)</Label>
            <Input
              id="f-banner"
              className="mt-1.5"
              value={form.bannerImage}
              onChange={(e) => patchForm({ bannerImage: e.target.value })}
              placeholder="https://…"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="f-open"
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => patchForm({ isOpen: e.target.checked })}
              className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
            />
            <Label htmlFor="f-open">Accepting applications</Label>
          </div>
        </div>
      </section>

      {/* Rules */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Rules</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="f-maxopen">Max open applications (0 = unlimited)</Label>
            <Input
              id="f-maxopen"
              type="number"
              min={0}
              className="mt-1.5"
              value={form.maxOpenApps}
              onChange={(e) => patchForm({ maxOpenApps: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="f-cooldown">Reapply cooldown after denial (days)</Label>
            <Input
              id="f-cooldown"
              type="number"
              min={0}
              className="mt-1.5"
              value={form.cooldownDays}
              onChange={(e) => patchForm({ cooldownDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="f-acctage">Minimum Discord account age (days)</Label>
            <Input
              id="f-acctage"
              type="number"
              min={0}
              className="mt-1.5"
              value={form.minAccountAgeDays}
              onChange={(e) => patchForm({ minAccountAgeDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="f-roleid">Required Discord role ID (optional)</Label>
            <Input
              id="f-roleid"
              className="mt-1.5"
              value={form.requiredRoleId}
              onChange={(e) => patchForm({ requiredRoleId: e.target.value })}
              placeholder="Leave empty for everyone"
            />
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-xl border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Discord notifications</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setTestOpen(true)}
            disabled={!form.webhookUrl}
          >
            <Send className="h-3.5 w-3.5" /> Send test
          </Button>
        </div>
        <div className="mt-4 grid gap-4">
          <div>
            <Label htmlFor="f-webhook">Webhook URL (falls back to the global one)</Label>
            <Input
              id="f-webhook"
              className="mt-1.5"
              value={form.webhookUrl}
              onChange={(e) => patchForm({ webhookUrl: e.target.value })}
              placeholder="https://discord.com/api/webhooks/…"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              id="f-wh-enabled"
              type="checkbox"
              checked={form.webhookEnabled}
              onChange={(e) => patchForm({ webhookEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
            />
            <Label htmlFor="f-wh-enabled">Send notifications for this form</Label>
          </div>
        </div>
      </section>

      {/* Fields */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Fields</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              patchForm({ fields: [...form.fields, EMPTY_FIELD()] })
            }
          >
            <Plus className="h-4 w-4" /> Add field
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {form.fields.map((f, i) => (
            <FieldEditor
              key={i}
              index={i}
              field={f}
              allFields={form.fields}
              onChange={(p) => patchField(i, p)}
              onRemove={() =>
                patchForm({ fields: form.fields.filter((_, j) => j !== i) })
              }
              canRemove={form.fields.length > 1}
            />
          ))}
        </div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <div className="rounded-lg border bg-background/95 p-2 shadow-lg backdrop-blur">
          <Button onClick={save} disabled={saving} size="lg">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "new" ? "Create form" : "Save changes"}
          </Button>
        </div>
      </div>

      <TestWebhookDialog
        open={testOpen}
        url={form.webhookUrl}
        onClose={() => setTestOpen(false)}
        onSend={testWebhook}
      />
    </div>
  );
}

function TestWebhookDialog({
  open,
  url,
  onClose,
  onSend,
}: {
  open: boolean;
  url: string;
  onClose: () => void;
  onSend: (url: string) => void;
}) {
  const [draft, setDraft] = React.useState(url);
  React.useEffect(() => setDraft(url), [url]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Send a test notification"
      description="Fires one test embed to this webhook."
    >
      <Input value={draft} onChange={(e) => setDraft(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" onClick={() => onSend(draft)} disabled={!draft.startsWith("https://")}>
          Send test
        </Button>
      </div>
    </Dialog>
  );
}

function FieldEditor({
  index,
  field,
  allFields,
  onChange,
  onRemove,
  canRemove,
}: {
  index: number;
  field: BuilderField;
  allFields: BuilderField[];
  onChange: (p: Partial<BuilderField>) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const isChoice = CHOICE_TYPES.includes(field.type);
  const isTexty = TEXTY_TYPES.includes(field.type);

  const others = allFields
    .filter((_, j) => j !== index && !CHOICE_TYPES.includes(allFields[j].type))
    .map((f) => ({
      value: allFields.indexOf(f).toString(),
      label: f.label || `Field ${allFields.indexOf(f) + 1}`,
    }));

  const conditionSource =
    field.visibleIf && others[Number(field.visibleIf.fieldId)]
      ? field.visibleIf.fieldId
      : "";

  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_180px]">
          <div>
            <Label htmlFor={`fl-${index}`}>Label</Label>
            <Input
              id={`fl-${index}`}
              className="mt-1.5"
              value={field.label}
              onChange={(e) => onChange({ label: e.target.value })}
              placeholder="What's your Minecraft username?"
            />
          </div>
          <div>
            <Label htmlFor={`ft-${index}`}>Type</Label>
            <Select
              id={`ft-${index}`}
              className="mt-1.5"
              options={FIELD_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
              value={field.type}
              onChange={(v) =>
                onChange({
                  type: v,
                  options:
                    CHOICE_TYPES.includes(v) && !field.options
                      ? [
                          { value: "1", label: "Option 1" },
                          { value: "2", label: "Option 2" },
                        ]
                      : field.options,
                })
              }
            />
          </div>
        </div>
        {canRemove && (
          <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Remove field">
            <Trash2 className="h-4 w-4 text-muted-foreground" />
          </Button>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`fd-${index}`}>Description (optional)</Label>
          <Input
            id={`fd-${index}`}
            className="mt-1.5"
            value={field.description}
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </div>
        <div>
          <Label htmlFor={`fp-${index}`}>Placeholder (optional)</Label>
          <Input
            id={`fp-${index}`}
            className="mt-1.5"
            value={field.placeholder}
            onChange={(e) => onChange({ placeholder: e.target.value })}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={field.required}
            onChange={(e) => onChange({ required: e.target.checked })}
            className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
          />
          Required
        </label>
      </div>

      {isTexty && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor={`fmin-${index}`}>Min length</Label>
            <Input
              id={`fmin-${index}`}
              type="number"
              min={0}
              className="mt-1.5"
              value={field.minLength ?? ""}
              onChange={(e) =>
                onChange({ minLength: e.target.value === "" ? null : Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label htmlFor={`fmax-${index}`}>Max length</Label>
            <Input
              id={`fmax-${index}`}
              type="number"
              min={0}
              className="mt-1.5"
              value={field.maxLength ?? ""}
              onChange={(e) =>
                onChange({ maxLength: e.target.value === "" ? null : Number(e.target.value) })
              }
            />
          </div>
          <div>
            <Label htmlFor={`frx-${index}`}>Regex (optional)</Label>
            <Input
              id={`frx-${index}`}
              className="mt-1.5 font-mono text-xs"
              value={field.regex ?? ""}
              onChange={(e) => onChange({ regex: e.target.value || null })}
              placeholder="^[A-Za-z0-9_]{3,16}$"
            />
          </div>
        </div>
      )}

      {isChoice && field.options && (
        <div className="mt-3">
          <Label>Options</Label>
          <div className="mt-1.5 space-y-2">
            {field.options.map((o, oi) => (
              <div key={oi} className="flex gap-2">
                <Input
                  value={o.label}
                  onChange={(e) => {
                    const options = [...field.options!];
                    options[oi] = { value: e.target.value, label: e.target.value };
                    onChange({ options });
                  }}
                  placeholder={`Option ${oi + 1}`}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove option"
                  onClick={() =>
                    onChange({
                      options: field.options!.filter((_, x) => x !== oi),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() =>
              onChange({
                options: [
                  ...field.options!,
                  { value: `opt${field.options!.length + 1}`, label: "" },
                ],
              })
            }
          >
            <Plus className="h-3.5 w-3.5" /> Add option
          </Button>
        </div>
      )}

      {/* Conditional visibility */}
      <div className="mt-4 rounded-lg border border-dashed p-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Show only if</span>
          <Select
            className="w-44"
            options={[{ value: "", label: "Always visible" }, ...others.map((o) => ({ value: o.value, label: o.label }))]}
            value={conditionSource}
            onChange={(v) =>
              onChange({ visibleIf: v === "" ? null : { fieldId: v, operator: "equals", value: "" } })
            }
          />
          {field.visibleIf && (
            <>
              <Select
                className="w-28"
                options={[
                  { value: "equals", label: "equals" },
                  { value: "not", label: "is not" },
                  { value: "contains", label: "contains" },
                ]}
                value={field.visibleIf.operator}
                onChange={(v) =>
                  onChange({
                    visibleIf: { ...field.visibleIf!, operator: v },
                  })
                }
              />
              <Input
                className="w-40"
                value={field.visibleIf.value}
                onChange={(e) =>
                  onChange({
                    visibleIf: { ...field.visibleIf!, value: e.target.value },
                  })
                }
                placeholder="value"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
