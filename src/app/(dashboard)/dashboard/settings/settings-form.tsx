"use client";

import * as React from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import type {
  SiteSettings,
  EmbedTemplates,
  DiscordSettings,
} from "@/lib/settings";
import type { AppRole } from "@/lib/enums";

interface Props {
  site: SiteSettings;
  staffRoles: { discordRoleId: string; appRole: string }[];
  embeds: EmbedTemplates;
  discord: DiscordSettings;
}

export function SettingsForm({ site, staffRoles, embeds, discord }: Props) {
  const { toast } = useToast();
  const [siteDraft, setSiteDraft] = React.useState(site);
  const [roles, setRoles] = React.useState(staffRoles);
  const [embedsDraft, setEmbedsDraft] = React.useState(embeds);
  const [discordDraft, setDiscordDraft] = React.useState(discord);
  const [saving, setSaving] = React.useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: siteDraft,
          staffRoles: { mappings: roles },
          embeds: embedsDraft,
          discord: discordDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Couldn't save settings", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Settings saved", variant: "success" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Site identity */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Site</h2>
        <div className="mt-4 grid gap-4">
          <div>
            <Label htmlFor="s-name">Site name</Label>
            <Input
              id="s-name"
              className="mt-1.5"
              value={siteDraft.siteName}
              onChange={(e) => setSiteDraft({ ...siteDraft, siteName: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="s-accent">Accent color</Label>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                type="color"
                aria-label="Pick accent color"
                value={siteDraft.accentColor}
                onChange={(e) => setSiteDraft({ ...siteDraft, accentColor: e.target.value })}
                className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background"
              />
              <Input
                id="s-accent"
                className="w-32 font-mono text-xs"
                value={siteDraft.accentColor}
                onChange={(e) => setSiteDraft({ ...siteDraft, accentColor: e.target.value })}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              One color drives buttons, links and focus rings across the whole app.
            </p>
          </div>
          <div>
            <Label htmlFor="s-theme">Default theme</Label>
            <Select
              id="s-theme"
              className="mt-1.5"
              options={[
                { value: "dark", label: "Dark" },
                { value: "light", label: "Light" },
              ]}
              value={siteDraft.defaultTheme}
              onChange={(v) => setSiteDraft({ ...siteDraft, defaultTheme: v as "dark" | "light" })}
            />
          </div>
        </div>
      </section>

      {/* Staff roles */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Staff roles</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Map Discord role IDs to permissions. Highest match wins. Roles refresh on each sign-in.
        </p>
        <div className="mt-4 space-y-2">
          {roles.map((r, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={r.discordRoleId}
                onChange={(e) => {
                  const next = [...roles];
                  next[i] = { ...next[i], discordRoleId: e.target.value };
                  setRoles(next);
                }}
                placeholder="Discord role ID"
                className="font-mono text-xs"
              />
              <Select
                className="w-36"
                options={[
                  { value: "owner", label: "Owner" },
                  { value: "admin", label: "Admin" },
                  { value: "reviewer", label: "Reviewer" },
                ]}
                value={r.appRole}
                onChange={(v) => {
                  const next = [...roles];
                  next[i] = { ...next[i], appRole: v };
                  setRoles(next);
                }}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove mapping"
                onClick={() => setRoles(roles.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => setRoles([...roles, { discordRoleId: "", appRole: "reviewer" }])}
        >
          <Plus className="h-3.5 w-3.5" /> Add mapping
        </Button>
      </section>

      {/* Discord */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Discord</h2>
        <div className="mt-4 grid gap-4">
          <div>
            <Label htmlFor="s-guild">Guild ID</Label>
            <Input
              id="s-guild"
              className="mt-1.5 font-mono text-xs"
              value={discordDraft.guildId}
              onChange={(e) => setDiscordDraft({ ...discordDraft, guildId: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="s-webhook">Global webhook URL</Label>
            <Input
              id="s-webhook"
              className="mt-1.5"
              value={discordDraft.webhookUrl}
              onChange={(e) => setDiscordDraft({ ...discordDraft, webhookUrl: e.target.value })}
              placeholder="https://discord.com/api/webhooks/…"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Used when a form doesn&apos;t set its own webhook.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="s-bot"
              type="checkbox"
              checked={discordDraft.botEnabled}
              onChange={(e) => setDiscordDraft({ ...discordDraft, botEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-input accent-[hsl(var(--accent))]"
            />
            <Label htmlFor="s-bot">Bot mode, DM applicants on decisions and auto-assign role</Label>
          </div>
          <div>
            <Label htmlFor="s-accrole">Role ID to assign on acceptance</Label>
            <Input
              id="s-accrole"
              className="mt-1.5 font-mono text-xs"
              value={discordDraft.acceptedRoleId}
              onChange={(e) => setDiscordDraft({ ...discordDraft, acceptedRoleId: e.target.value })}
            />
          </div>
        </div>
      </section>

      {/* Embed templates */}
      <section className="rounded-xl border bg-card p-6">
        <h2 className="font-medium">Notification templates</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Placeholders: {"{user}"} {"{form}"} {"{status}"} {"{reason}"} {"{site}"}
        </p>
        <div className="mt-4 grid gap-4">
          {(
            [
              ["submitted", "New submission"],
              ["accepted", "Accepted"],
              ["denied", "Denied"],
              ["status_changed", "Status changed"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <Label htmlFor={`tpl-${key}`}>{label}</Label>
              <Input
                id={`tpl-${key}`}
                className="mt-1.5"
                value={embedsDraft[key]}
                onChange={(e) => setEmbedsDraft({ ...embedsDraft, [key]: e.target.value })}
              />
            </div>
          ))}
        </div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <div className="rounded-lg border bg-background/95 p-2 shadow-lg backdrop-blur">
          <Button onClick={save} disabled={saving} size="lg">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}
