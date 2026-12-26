"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  Clock,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttachmentGallery, EvidenceUpload } from "@/components/shared/evidence-upload";
import { TICKET_MAX_ATTACHMENTS, TICKET_STATUS_LABELS } from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

const STATUS_TONE = {
  open: "bg-blue-50 text-blue-700 border-blue-200",
  in_progress: "bg-indigo-50 text-indigo-700 border-indigo-200",
  waiting_customer: "bg-amber-50 text-amber-800 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

const PRIORITY_TONE = {
  low: "bg-slate-100 text-slate-600",
  normal: "bg-slate-100 text-slate-600",
  high: "bg-red-50 text-red-700",
  urgent: "bg-red-100 text-red-800",
};

const textareaClass =
  "flex min-h-[110px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleString();
}

/** @param {any} raw */
function normalizeTicket(raw) {
  return {
    ...raw,
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    messages: (raw.messages || []).map((m) => ({
      ...m,
      attachments: Array.isArray(m.attachments) ? m.attachments : [],
    })),
  };
}

/** @param {{ initial: any }} props */
export function SupportTicketView({ initial }) {
  const [ticket, setTicket] = useState(() => normalizeTicket(initial));
  const [reply, setReply] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [ratingSaving, setRatingSaving] = useState(false);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`/api/customer/support-tickets/${initial.id}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.success) setTicket(normalizeTicket(json.data));
        else if (!silent) toast.error(json.error || "Could not refresh the ticket");
      } catch {
        if (!silent) toast.error("Network error — try again");
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [initial.id],
  );

  useEffect(() => {
    const timer = setInterval(() => refresh({ silent: true }), 15000);
    const onFocus = () => refresh({ silent: true });
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim()) {
      toast.error("Write a message before sending");
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/customer/support-tickets/${initial.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply.trim(), attachments }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not send your reply");
        setSending(false);
        return;
      }
      const message = {
        ...json.data.message,
        attachments: Array.isArray(json.data.message.attachments)
          ? json.data.message.attachments
          : [],
      };
      setTicket((prev) => ({
        ...prev,
        status: json.data.status,
        resolvedAt: json.data.status === "open" ? null : prev.resolvedAt,
        updatedAt: new Date().toISOString(),
        messages: prev.messages.some((m) => m.id === message.id)
          ? prev.messages
          : [...prev.messages, message],
      }));
      setReply("");
      setAttachments([]);
      toast.success("Reply sent to support");
    } catch {
      toast.error("Network error — please try again");
    }
    setSending(false);
  }

  async function rate(value) {
    setRatingSaving(true);
    try {
      const res = await fetch(`/api/customer/support-tickets/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ satisfactionRating: value }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not save your rating");
        setRatingSaving(false);
        return;
      }
      setTicket((prev) => ({ ...prev, satisfactionRating: json.data.satisfactionRating }));
      toast.success("Thanks for rating our support");
    } catch {
      toast.error("Network error — please try again");
    }
    setRatingSaving(false);
  }

  const statusLabel = TICKET_STATUS_LABELS[ticket.status] || ticket.status;
  const canReply = ticket.status !== "closed";
  const canRate = ticket.status === "resolved" || ticket.status === "closed";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/support"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All support tickets
        </Link>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refresh()}
          disabled={refreshing}
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-primary">{ticket.reference}</span>
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                STATUS_TONE[ticket.status] || STATUS_TONE.open,
              )}
            >
              {statusLabel}
            </span>
            {ticket.priority && ticket.priority !== "normal" && ticket.priority !== "low" ? (
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  PRIORITY_TONE[ticket.priority] || PRIORITY_TONE.normal,
                )}
              >
                {ticket.priority === "urgent" ? "Urgent priority" : "High priority"}
              </span>
            ) : null}
          </div>
          <CardTitle className="text-xl">{ticket.subject}</CardTitle>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>{ticket.categoryLabel}</span>
            {ticket.order ? (
              <Link
                href={`/dashboard/orders/${ticket.order.id}`}
                className="font-medium text-primary hover:underline"
              >
                Order {ticket.order.code}
              </Link>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden />
              Opened {formatDate(ticket.createdAt)}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {ticket.status === "waiting_customer" ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Support has replied and is waiting for your response below.
            </div>
          ) : null}
          {ticket.status === "resolved" ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              This ticket was marked resolved. Reply below if the issue is not fixed and it will
              reopen automatically.
            </div>
          ) : null}
          {ticket.status === "closed" ? (
            <div className="rounded-lg border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              This ticket is closed. If you still need help,{" "}
              <Link href="/dashboard/support" className="font-medium text-primary hover:underline">
                open a new ticket
              </Link>
              .
            </div>
          ) : null}
          {ticket.resolution && (ticket.status === "resolved" || ticket.status === "closed") ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                Resolution
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-emerald-950">
                {ticket.resolution}
              </p>
            </div>
          ) : null}
          {Array.isArray(ticket.attachments) && ticket.attachments.length > 0 ? (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Evidence you attached
              </p>
              <AttachmentGallery urls={ticket.attachments} className="!mt-0" />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Conversation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {ticket.messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            ticket.messages.map((m) => {
              if (m.authorRole === "system") {
                return (
                  <div key={m.id} className="flex justify-center">
                    <span className="max-w-full rounded-full bg-muted px-3 py-1 text-center text-[11px] text-muted-foreground">
                      {m.body} · {formatDate(m.createdAt)}
                    </span>
                  </div>
                );
              }
              const mine = m.authorRole === "customer";
              return (
                <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[92%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[82%]",
                      mine
                        ? "rounded-br-sm border-primary/20 bg-primary/[0.06]"
                        : "rounded-bl-sm bg-white",
                    )}
                  >
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {mine ? "You" : m.authorName || "Market Junction Support"} ·{" "}
                      {formatDate(m.createdAt)}
                    </p>
                    <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                    <AttachmentGallery urls={m.attachments} />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {canRate ? (
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">
                {ticket.satisfactionRating
                  ? "Thank you for rating this resolution"
                  : "How was our support?"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your rating helps us improve buyer protection on Market Junction.
              </p>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="Rate this resolution">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = (ticket.satisfactionRating || 0) >= value;
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={ratingSaving}
                    onClick={() => rate(value)}
                    aria-label={`${value} star${value > 1 ? "s" : ""}`}
                    aria-pressed={active}
                    className="rounded-md p-1 transition hover:bg-amber-50 disabled:opacity-60"
                  >
                    <Star
                      className={cn(
                        "h-6 w-6",
                        active ? "fill-amber-400 text-amber-400" : "text-muted-foreground",
                      )}
                      aria-hidden
                    />
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canReply ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Reply to support</CardTitle>
            {ticket.status === "resolved" ? (
              <p className="text-xs text-muted-foreground">
                Sending a reply will reopen this ticket.
              </p>
            ) : null}
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={sendReply}>
              <textarea
                className={textareaClass}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                maxLength={4000}
                placeholder="Add more details or answer support's question…"
                aria-label="Reply message"
              />
              <EvidenceUpload
                value={attachments}
                onChange={setAttachments}
                folder="support"
                max={TICKET_MAX_ATTACHMENTS}
                disabled={sending}
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-muted-foreground">
                  Never include your PIN, OTP, or password in a message or photo.
                </p>
                <Button type="submit" disabled={sending || !reply.trim()}>
                  <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  {sending ? "Sending…" : "Send reply"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
