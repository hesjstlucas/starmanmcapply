"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { DiscordMark } from "@/components/discord-mark";
import { useToast } from "@/components/ui/toast";

export function LoginButtons({
  devLoginEnabled,
  presetRoles,
}: {
  devLoginEnabled: boolean;
  presetRoles: string[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = React.useState<string | null>(null);

  async function devLogin(preset: string) {
    setBusy(preset);
    try {
      const res = await fetch("/api/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Dev login failed", description: json.error, variant: "error" });
        return;
      }
      toast({ title: `Signed in as ${preset}`, variant: "success" });
      router.push("/");
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const label: Record<string, string> = {
    applicant: "Enter as applicant",
    reviewer: "Enter as reviewer",
    admin: "Enter as admin",
    owner: "Enter as owner",
  };

  return (
    <div className="w-full">
      <Button
        className="w-full"
        size="lg"
        onClick={() => signIn("discord", { callbackUrl: "/" })}
      >
        <DiscordMark className="h-4 w-4" />
        Continue with Discord
      </Button>

      {devLoginEnabled && (
        <div className="mt-8 rounded-xl border border-dashed p-4">
          <p className="text-sm text-muted-foreground">
            No Discord OAuth configured, browse with a preview account instead.
            Set real credentials in .env to hide these.
          </p>
          <div className="mt-3 grid gap-2">
            {presetRoles.map((preset) => (
              <Button
                key={preset}
                variant="outline"
                size="sm"
                disabled={busy !== null}
                onClick={() => devLogin(preset)}
              >
                {label[preset] ?? preset}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
