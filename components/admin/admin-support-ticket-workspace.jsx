"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Mail,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  StickyNote,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttachmentGallery, EvidenceUpload } from "@/components/shared/evidence-upload";
import {
  TICKET_MAX_ATTACHMENTS,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  isTicketOverdue,
  ticketSlaDeadline,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

const STATUS_TONE = {
  open: "bg-blue-50 text-blue-700 border-blue-200",
  in_progress: "bg-indigo-50 text-indigo-700 border-indigo-200",
  waiting_customer: "bg-amber-50 text-amber-800 border-amber-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

const textareaClass =
  "flex min-h-[110px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleString();
}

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
export function AdminSupportTicketWorkspace({ initial }) {
  const [ticket, setTicket] = useState(() => normalizeTicket(initial));
  const [status, setStatus] = useState(initial.status);
  const [priority, setPriority] = useState(initial.priority);
  const [assignedTo, setAssignedTo] = useState(initial.assignedTo || "");
  const [resolution, setResolution] = useState(initial.resolution || "");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [replyMode, setReplyMode] = useState("public"); // public | internal
  const [reply, setReply] = useState("");
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [sending, setSending] = useState(false);

  const loadTicket = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`/api/admin/support-tickets/${initial.id}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (json.success && json.data) {
          const next = normalizeTicket(json.data);
          setTicket(next);
          setStatus(next.status);
          setPriority(next.priority);
          setAssignedTo(next.assignedTo || "");
          setResolution(next.resolution || "");
        } else if (!silent) {
          toast.error(json.error || "Could not refresh the ticket");
        }
      } catch {
        if (!silent) toast.error("Network error — try again");
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [initial.id],
  );

  useEffect(() => {
    const timer = setInterval(() => loadTicket({ silent: true }), 20000);
    return () => clearInterval(timer);
  }, [loadTicket]);

  async function saveChanges(e, overrides = {}) {
    if (e) e.preventDefault();
    const next = { status, priority, assignedTo, resolution, ...overrides };
    if ((next.status === "resolved" || next.status === "closed") && !next.resolution.trim()) {
      toast.error("Add a resolution summary before resolving the ticket");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/support-tickets/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: next.status,
          priority: next.priority,
          assignedTo: next.assignedTo.trim() || null,
          resolution: next.resolution.trim() || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not update the ticket");
        setSaving(false);
        return;
      }
      toast.success("Ticket updated");
      await loadTicket({ silent: true });
    } catch {
      toast.error("Network error — please try again");
    }
    setSaving(false);
  }

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim()) {
      toast.error("Write a message first");
      return;
    }
    if (replyMode === "public" && ticket.status === "closed") {
      toast.error("Reopen the ticket before replying to the customer");
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/admin/support-tickets/${initial.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: reply.trim(),
          attachments: replyAttachments,
          isInternal: replyMode === "internal",
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not add the message");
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
        resolvedAt: json.data.status === "waiting_customer" ? null : prev.resolvedAt,
        closedAt: json.data.status === "waiting_customer" ? null : prev.closedAt,
        updatedAt: new Date().toISOString(),
        messages: prev.messages.some((m) => m.id === message.id)
          ? prev.messages
          : [...prev.messages, message],
      }));
      setStatus(json.data.status);
      setReply("");
      setReplyAttachments([]);
      toast.success(replyMode === "internal" ? "Internal note added" : "Reply sent to customer");
    } catch {
      toast.error("Network error — please try again");
    }
    setSending(false);
  }

  const overdue = isTicketOverdue(ticket);
  const deadline = ticketSlaDeadline(ticket);
  const closed = ticket.status === "resolved" || ticket.status === "closed";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/support"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Support queue
        </Link>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => loadTicket()}
          disabled={refreshing}
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold text-primary">{ticket.reference}</span>
        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
            STATUS_TONE[ticket.status] || STATUS_TONE.open,
          )}
        >
          {TICKET_STATUS_LABELS[ticket.status] || ticket.status}
        </span>
        {overdue ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
            <AlertTriangle className="h-3 w-3" aria-hidden />
            SLA overdue
          </span>
        ) : null}
        {ticket.satisfactionRating ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            <Star className="h-3 w-3 fill-current" aria-hidden />
            Customer rating {ticket.satisfactionRating}/5
          </span>
        ) : null}
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">{ticket.subject}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{ticket.categoryLabel}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden />
            Opened {formatDate(ticket.createdAt)}
          </span>
          {!closed && deadline ? (
            <span className={overdue ? "font-semibold text-red-700" : ""}>
              Response target {formatDate(deadline)}
            </span>
          ) : null}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Conversation</CardTitle>
              <p className="text-xs text-muted-foreground">
                Internal notes are highlighted and never shown to the customer.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {ticket.messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages yet.</p>
              ) : (
                ticket.messages.map((m) => {
                  if (m.authorRole === "system") {
                    return (
                      <div key={m.id} className="flex justify-center">
                        <span
                          className={cn(
                            "max-w-full rounded-full px-3 py-1 text-center text-[11px]",
                            m.isInternal
                              ? "border border-dashed border-amber-300 bg-amber-50 text-amber-900"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {m.isInternal ? "Internal · " : ""}
                          {m.body}
                          {m.authorName ? ` · ${m.authorName}` : ""} · {formatDate(m.createdAt)}
                        </span>
                      </div>
                    );
                  }
                  const mine = m.authorRole === "support";
                  const internal = Boolean(m.isInternal);
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[94%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[86%]",
                          internal
                            ? "border-amber-300 bg-amber-50/80"
                            : mine
                              ? "rounded-br-sm border-primary/20 bg-primary/[0.06]"
                              : "rounded-bl-sm bg-white",
                        )}
                      >
                        <p className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {internal ? (
                            <StickyNote className="h-3 w-3 text-amber-700" aria-hidden />
                          ) : null}
                          {internal
                            ? `Internal note · ${m.authorName || "Support"}`
                            : mine
                              ? `${m.authorName || "Support"} → customer`
                              : `${m.authorName || "Customer"} · customer`}{" "}
                          · {formatDate(m.createdAt)}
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

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  {replyMode === "internal" ? "Add internal note" : "Reply to customer"}
                </CardTitle>
                <div className="flex rounded-lg border bg-muted/40 p-0.5" role="group" aria-label="Message type">
                  <button
                    type="button"
                    onClick={() => setReplyMode("public")}
                    className={cn(
                      "rounded-md px-3 py-1 text-xs font-semibold transition",
                      replyMode === "public"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Public reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyMode("internal")}
                    className={cn(
                      "rounded-md px-3 py-1 text-xs font-semibold transition",
                      replyMode === "internal"
                        ? "bg-amber-100 text-amber-900 shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Internal note
                  </button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {replyMode === "internal"
                  ? "Only staff can see internal notes; the customer is not notified."
                  : ticket.status === "closed"
                    ? "This ticket is closed. Reopen it in the panel on the right before sending a public reply."
                    : "Public replies notify the customer and move the ticket to Waiting on you."}
              </p>
            </CardHeader>
            <CardContent>
              <form className="space-y-3" onSubmit={sendReply}>
                <textarea
                  className={textareaClass}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  maxLength={4000}
                  placeholder={
                    replyMode === "internal"
                      ? "Share investigation notes with the support team…"
                      : "Write a clear, helpful reply to the customer…"
                  }
                  aria-label={replyMode === "internal" ? "Internal note" : "Public reply"}
                />
                <EvidenceUpload
                  value={replyAttachments}
                  onChange={setReplyAttachments}
                  folder="support"
                  max={TICKET_MAX_ATTACHMENTS}
                  disabled={sending}
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-muted-foreground">
                    Never ask the customer for a PIN, OTP, or password.
                  </p>
                  <Button type="submit" disabled={sending || !reply.trim()}>
                    <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                    {sending
                      ? "Sending…"
                      : replyMode === "internal"
                        ? "Save internal note"
                        : "Send reply"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Ticket controls</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={saveChanges}>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-ticket-status">Status</Label>
                  <select
                    id="admin-ticket-status"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {TICKET_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {TICKET_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-ticket-priority">Priority</Label>
                  <select
                    id="admin-ticket-priority"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    {TICKET_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {TICKET_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-ticket-assignee">Assigned to</Label>
                  <Input
                    id="admin-ticket-assignee"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="Support agent name or email"
                    maxLength={160}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-ticket-resolution">Resolution summary</Label>
                  <textarea
                    id="admin-ticket-resolution"
                    className={cn(textareaClass, "min-h-[92px]")}
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    maxLength={2000}
                    placeholder="Required before marking resolved or closed. Shown to the customer."
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving…" : "Save changes"}
                  </Button>
                  {ticket.status !== "resolved" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveChanges(null, { status: "resolved" })}
                    >
                      Mark resolved
                    </Button>
                  ) : null}
                  {ticket.status !== "closed" ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveChanges(null, { status: "closed" })}
                    >
                      Close ticket
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveChanges(null, { status: "open" })}
                    >
                      Reopen ticket
                    </Button>
                  )}
                </div>
                {ticket.resolution && closed ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950">
                    <p className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                      Current resolution sent to customer
                    </p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{ticket.resolution}</p>
                  </div>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Customer & order</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <p className="font-semibold">{ticket.customer?.name || "Customer"}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail className="h-3 w-3" aria-hidden />
                    {ticket.customer?.email}
                  </p>
                  {ticket.customer?.phone ? (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="h-3 w-3" aria-hidden />
                      {ticket.customer.phone}
                    </p>
                  ) : null}
                </div>
              </div>
              {ticket.order ? (
                <div className="rounded-lg border p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5" aria-hidden />
                    Related order
                  </p>
                  <Link
                    href={`/admin/orders/${ticket.order.id}`}
                    className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-semibold text-primary hover:underline"
                  >
                    {ticket.order.code}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </Link>
                  <p className="mt-1 text-xs text-muted-foreground">
                    ${Number(ticket.order.total).toFixed(2)} · {ticket.order.orderStatus} · payment{" "}
                    {ticket.order.paymentStatus}
                  </p>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  Not linked to an order.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 border-t pt-3 text-xs text-muted-foreground">
                <div>
                  <p className="font-semibold text-foreground">Category</p>
                  <p className="mt-0.5">{ticket.categoryLabel}</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">Last updated</p>
                  <p className="mt-0.5">{formatDate(ticket.updatedAt)}</p>
                </div>
                {ticket.resolvedAt ? (
                  <div>
                    <p className="font-semibold text-foreground">Resolved</p>
                    <p className="mt-0.5">{formatDate(ticket.resolvedAt)}</p>
                  </div>
                ) : null}
                {ticket.closedAt ? (
                  <div>
                    <p className="font-semibold text-foreground">Closed</p>
                    <p className="mt-0.5">{formatDate(ticket.closedAt)}</p>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
