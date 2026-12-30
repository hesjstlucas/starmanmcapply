"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X, MessageSquareWarning, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { ApplicationStatus } from "@/lib/enums";

type Action = "accept" | "deny" | "interview" | "info" | "reopen";

const ACTIONS: { key: Action; label: string; icon: React.ReactNode; reasonRequired: boolean; tone: "default" | "outline" | "destructive" }[] = [
  { key: "accept", label: "Accept", icon: <Check className="h-4 w-4" />, reasonRequired: false, tone: "default" },
  { key: "interview", label: "Mark as interview", icon: <MessageSquareWarning className="h-4 w-4" />, reasonRequired: false, tone: "outline" },
  { key: "info", label: "Request more info", icon: <Info className="h-4 w-4" />, reasonRequired: true, tone: "outline" },
  { key: "deny", label: "Deny", icon: <X className="h-4 w-4" />, reasonRequired: true, tone: "destructive" },
];

export function DecisionBar({
  applicationId,
  currentStatus,
}: {
  applicationId: string;
  currentStatus: ApplicationStatus;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, setPending] = React.useState<Action | null>(null);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function act(action: Action, withReason?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/applications/${applicationId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: withReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Action failed", description: json.error, variant: "error" });
        return;
      }
      toast({
        title:
          action === "accept"
            ? "Application accepted"
            : action === "deny"
              ? "Application denied"
              : action === "interview"
                ? "Marked as interview"
                : "Info requested",
        variant: "success",
      });
      setPending(null);
      setReason("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function reopen() {
    setBusy(true);
    try {
      const res = await fetch(`/api/applications/${applicationId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reopen" }),
      });
      if (!res.ok) {
        const json = await res.json();
        toast({ title: "Reopen failed", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Application reopened", variant: "success" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const settled = currentStatus === "accepted" || currentStatus === "denied";

  return (
    <>
      <div className="mt-4 rounded-xl border bg-card p-5">
        <h2 className="text-sm font-medium">Actions</h2>
        <div className="mt-3 grid gap-2">
          {ACTIONS.map((a) => (
            <Button
              key={a.key}
              variant={a.tone}
              size="sm"
              disabled={settled || busy}
              onClick={() => {
                if (a.reasonRequired) {
                  setPending(a.key);
                } else {
                  act(a.key);
                }
              }}
            >
              {a.icon}
              {a.label}
            </Button>
          ))}
        </div>
        {settled && (
          <>
            <p className="mt-3 text-xs text-muted-foreground">
              This application is settled. Reopening returns it to the queue.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 w-full"
              disabled={busy}
              onClick={reopen}
            >
              Reopen
            </Button>
          </>
        )}
      </div>

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending === "deny" ? "Deny application" : "Request more info"}
        description="This reason is sent to the applicant."
      >
        <div>
          <Label htmlFor="reason">Reason</Label>
          <Textarea
            id="reason"
            className="mt-2"
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              pending === "deny"
                ? "Why the application was denied"
                : "What extra information you need"
            }
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant={pending === "deny" ? "destructive" : "default"}
              size="sm"
              disabled={busy || !reason.trim()}
              onClick={() => pending && act(pending, reason.trim())}
            >
              {pending === "deny" ? "Deny" : "Send request"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
