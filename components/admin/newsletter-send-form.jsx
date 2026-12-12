"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Send } from "lucide-react";

export function NewsletterSendForm() {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/newsletter/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not send newsletter");
      setResult(json.data);
      toast.success(
        json.data.sent > 0
          ? `Newsletter sent to ${json.data.sent} subscriber(s)`
          : "Newsletter processed — see result below"
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send newsletter");
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Send a newsletter</CardTitle>
        <CardDescription>
          Emails all active subscribers. Delivery uses the store SMTP settings
          (SMTP_HOST) — if SMTP is not configured, sends are reported as skipped.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="newsletter-subject">Subject</Label>
            <Input
              id="newsletter-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="New deals this week on Market Junction"
              required
              minLength={3}
              maxLength={200}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="newsletter-message">Message</Label>
            <textarea
              id="newsletter-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your newsletter update…"
              required
              minLength={10}
              rows={8}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <Button type="submit" disabled={sending}>
            <Send className="mr-2 h-4 w-4" aria-hidden />
            {sending ? "Sending…" : "Send to subscribers"}
          </Button>
          {result ? (
            <p className="text-sm text-muted-foreground" role="status">
              Recipients: {result.recipients} · Sent: {result.sent} · Skipped (no SMTP):
              {" "}{result.skipped} · Failed: {result.failed}
            </p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
