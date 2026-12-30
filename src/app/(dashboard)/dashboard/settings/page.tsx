import { requireRole } from "@/lib/permissions";
import { getAllSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireRole("owner");
  const settings = await getAllSettings();

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-2 text-muted-foreground">
        Everything here is stored in your database, no redeploy needed.
      </p>
      <div className="mt-8 max-w-2xl">
        <SettingsForm
          site={settings.site}
          staffRoles={settings.staffRoles.mappings}
          embeds={settings.embeds}
          discord={settings.discord}
        />
      </div>
    </div>
  );
}
