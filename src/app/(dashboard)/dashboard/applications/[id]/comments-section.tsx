"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RoleBadge } from "@/components/role-badge";
import { useToast } from "@/components/ui/toast";
import type { AppRole } from "@/lib/enums";
import { formatDateTime } from "@/lib/utils";

interface CommentItem {
  id: string;
  body: string;
  author: string;
  role: string;
  createdAt: string;
}

export function CommentsSection({
  applicationId,
  initialComments,
}: {
  applicationId: string;
  initialComments: CommentItem[];
}) {
  const { toast } = useToast();
  const [comments, setComments] = React.useState(initialComments);
  const [body, setBody] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function post() {
    if (!body.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/applications/${applicationId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ title: "Couldn't add note", description: json.error, variant: "error" });
        return;
      }
      setComments((prev) => [
        ...prev,
        {
          id: json.comment.id,
          body: json.comment.body,
          author: json.comment.author.globalName ?? json.comment.author.username,
          role: "reviewer",
          createdAt: json.comment.createdAt,
        },
      ]);
      setBody("");
      toast({ title: "Note added", variant: "success" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8" aria-label="Internal notes">
      <h2 className="text-sm font-medium text-muted-foreground">
        Internal notes, only visible to staff
      </h2>
      <div className="mt-3 space-y-3">
        {comments.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No notes yet. Leave context for the next reviewer.
          </p>
        )}
        {comments.map((c) => (
          <div key={c.id} className="rounded-lg border bg-card p-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">{c.author}</span>
              <RoleBadge role={c.role as AppRole} />
              <span className="text-xs text-muted-foreground">
                {formatDateTime(c.createdAt)}
              </span>
            </div>
            {/* Plain text via React text nodes, user input never rendered as HTML. */}
            <p className="mt-1.5 whitespace-pre-wrap text-sm">{c.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <Textarea
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add an internal note…"
        />
        <div className="mt-2 flex justify-end">
          <Button size="sm" onClick={post} disabled={busy || !body.trim()}>
            Add note
          </Button>
        </div>
      </div>
    </section>
  );
}
