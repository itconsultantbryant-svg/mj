"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const NEXT = {
  new: [
    { status: "reviewed", label: "Mark reviewed" },
    { status: "resolved", label: "Resolve" },
  ],
  reviewed: [{ status: "resolved", label: "Resolve" }],
  resolved: [{ status: "reviewed", label: "Reopen" }],
};

export function FeedbackActions({ id, status }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function act(method, body) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Action failed");
      toast.success(method === "DELETE" ? "Feedback deleted" : "Feedback updated");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {(NEXT[status] || []).map((step) => (
        <Button
          key={step.status}
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => act("PATCH", { status: step.status })}
        >
          {step.label}
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="destructive"
        disabled={busy}
        onClick={() => act("DELETE")}
      >
        Delete
      </Button>
    </div>
  );
}
