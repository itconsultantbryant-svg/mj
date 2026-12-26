"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronRight,
  LifeBuoy,
  Mail,
  Phone,
  PlusCircle,
  ShieldAlert,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EvidenceUpload } from "@/components/shared/evidence-upload";
import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  TICKET_MAX_ATTACHMENTS,
  TICKET_STATUS_LABELS,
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
  "flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * @param {{ orders: { id: string; code: string; total: number }[] }} props
 */
export function SupportCenter({ orders }) {
  const router = useRouter();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("wrong_item");
  const [subject, setSubject] = useState("");
  const [orderId, setOrderId] = useState("");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const res = await fetch("/api/customer/support-tickets", { cache: "no-store" });
      const json = await res.json();
      if (json.success) setTickets(json.data || []);
    } catch {
      /* keep previous list */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function submit(e) {
    e.preventDefault();
    if (subject.trim().length < 4) {
      toast.error("Add a short subject");
      return;
    }
    if (description.trim().length < 10) {
      toast.error("Describe what happened in at least 10 characters");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/customer/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          subject: subject.trim(),
          orderId: orderId || null,
          description: description.trim(),
          attachments,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not open the ticket");
        setSaving(false);
        return;
      }
      toast.success(`Ticket ${json.data.reference} opened`);
      setSubject("");
      setOrderId("");
      setDescription("");
      setAttachments([]);
      await loadTickets();
      router.push(`/dashboard/support/${json.data.id}`);
    } catch {
      toast.error("Network error — please try again");
    }
    setSaving(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <LifeBuoy className="h-4 w-4 text-primary" aria-hidden />
              Your support tickets
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading your tickets…</p>
            ) : tickets.length === 0 ? (
              <div className="rounded-xl border border-dashed p-5 text-center">
                <p className="text-sm font-medium">No support requests yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Had a problem with an order or payment? Open a ticket and we&apos;ll track it
                  with a reference number until it&apos;s resolved.
                </p>
              </div>
            ) : (
              tickets.map((t) => {
                const last = t.messages?.[0];
                return (
                  <Link
                    key={t.id}
                    href={`/dashboard/support/${t.id}`}
                    className="block rounded-xl border p-4 transition hover:border-primary/40 hover:bg-primary/[0.02]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">{t.reference}</span>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                          STATUS_TONE[t.status] || STATUS_TONE.open,
                        )}
                      >
                        {TICKET_STATUS_LABELS[t.status] || t.status}
                      </span>
                      {(t.priority === "high" || t.priority === "urgent") &&
                      !["resolved", "closed"].includes(t.status) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          <ShieldAlert className="h-3 w-3" aria-hidden />
                          {t.priority === "urgent" ? "Urgent" : "Priority"}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{t.subject}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {TICKET_CATEGORY_LABELS[t.category] || t.category}
                          {t.order?.code ? ` · Order ${t.order.code}` : ""}
                        </p>
                      </div>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                    </div>
                    {last ? (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {last.authorRole === "support" ? "Support: " : ""}
                        {last.body}
                      </p>
                    ) : null}
                    <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" aria-hidden />
                      Updated {new Date(t.updatedAt).toLocaleString()}
                    </p>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/15 bg-primary/[0.03]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Need to reach a person directly?</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Support hours: Mon–Sat, 8:00–20:00 GMT. Never share your PIN, OTP, or password.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <a href="mailto:support@marketjunction.store">
                  <Mail className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Email
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href="tel:+231775592486">
                  <Phone className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Call
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <PlusCircle className="h-4 w-4 text-primary" aria-hidden />
            Report an issue
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Every report gets a reference number and an auditable status you can follow here.
          </p>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ticket-category">What went wrong?</Label>
                <select
                  id="ticket-category"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ticket-order">Related order (optional)</Label>
                <select
                  id="ticket-order"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                >
                  <option value="">Not about an order</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.code} — ${Number(o.total).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ticket-subject">Subject</Label>
              <Input
                id="ticket-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={140}
                placeholder="e.g. Received a different phone model"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ticket-description">What happened?</Label>
              <textarea
                id="ticket-description"
                className={textareaClass}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={4000}
                placeholder="Tell us what you ordered, what arrived (or didn't), and any details that help us investigate."
                required
              />
              <p className="text-right text-[11px] text-muted-foreground">{description.length}/4000</p>
            </div>

            <div className="space-y-1.5">
              <Label>Evidence photos (optional)</Label>
              <EvidenceUpload
                value={attachments}
                onChange={setAttachments}
                folder="support"
                max={TICKET_MAX_ATTACHMENTS}
                disabled={saving}
              />
              <p className="text-[11px] text-muted-foreground">
                Attach photos of the item, package, or receipt. Never upload photos showing PINs or
                one-time codes.
              </p>
            </div>

            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? "Opening ticket…" : "Submit report"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
