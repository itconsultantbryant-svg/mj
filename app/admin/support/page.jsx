import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  LifeBuoy,
  Search,
  UserRound,
} from "lucide-react";
import {
  TICKET_CATEGORIES,
  TICKET_CATEGORY_LABELS,
  TICKET_CATEGORY_VALUES,
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  isTicketOverdue,
  ticketSlaDeadline,
} from "@/lib/support-tickets";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "Support tickets" };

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

function one(value) {
  return typeof value === "string" ? value.trim() : "";
}

function buildQuery({ status, priority, category, q }, overrides = {}) {
  const p = new URLSearchParams();
  const merged = { status, priority, category, q, ...overrides };
  for (const key of ["status", "priority", "category", "q"]) {
    if (merged[key]) p.set(key, merged[key]);
  }
  const s = p.toString();
  return s ? `/admin/support?${s}` : "/admin/support";
}

/** @param {{ searchParams?: Record<string, string | string[] | undefined> }} props */
export default async function AdminSupportPage({ searchParams }) {
  const session = await auth();
  if (session?.user?.role !== "admin") redirect("/admin/login");

  const sp = searchParams || {};
  const statusRaw = one(sp.status);
  const priorityRaw = one(sp.priority);
  const categoryRaw = one(sp.category);
  const q = one(sp.q);
  const status = TICKET_STATUSES.includes(statusRaw) ? statusRaw : "";
  const priority = TICKET_PRIORITIES.includes(priorityRaw) ? priorityRaw : "";
  const category = TICKET_CATEGORY_VALUES.includes(categoryRaw) ? categoryRaw : "";

  /** @type {import("@prisma/client").Prisma.SupportTicketWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (category) where.category = category;
  if (q) {
    where.OR = [
      { reference: { contains: q, mode: "insensitive" } },
      { subject: { contains: q, mode: "insensitive" } },
      { customer: { is: { name: { contains: q, mode: "insensitive" } } } },
      { customer: { is: { email: { contains: q, mode: "insensitive" } } } },
      { order: { is: { code: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const [tickets, statusCounts, totalCount, openCount] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        order: { select: { id: true, code: true } },
        _count: { select: { messages: { where: { isInternal: false } } } },
      },
    }),
    prisma.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.supportTicket.count(),
    prisma.supportTicket.count({
      where: { status: { in: ["open", "in_progress", "waiting_customer"] } },
    }),
  ]);

  const countFor = (s) => statusCounts.find((c) => c.status === s)?._count?._all || 0;
  const filters = { status, priority, category, q };
  const hasFilters = Boolean(status || priority || category || q);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <LifeBuoy className="h-6 w-6 text-primary" aria-hidden />
            Support tickets
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buyer-protection complaints and support threads. {openCount} open · {totalCount} total.
            Reply targets: urgent 4h, high 12h, normal 24h, low 48h.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/feedback">App feedback</Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Filter by status">
        <Link
          href={buildQuery(filters, { status: "" })}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
            !status
              ? "border-primary bg-primary text-white"
              : "border-input bg-background text-muted-foreground hover:border-primary/40 hover:text-primary",
          )}
        >
          All <span className="opacity-75">{totalCount}</span>
        </Link>
        {TICKET_STATUSES.map((s) => (
          <Link
            key={s}
            href={buildQuery(filters, { status: s })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
              status === s
                ? "border-primary bg-primary text-white"
                : "border-input bg-background text-muted-foreground hover:border-primary/40 hover:text-primary",
            )}
          >
            {TICKET_STATUS_LABELS[s]} <span className="opacity-75">{countFor(s)}</span>
          </Link>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <form method="get" action="/admin/support" className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Reference, subject, customer, order…"
                className="pl-9"
                aria-label="Search support tickets"
              />
            </div>
            <select
              name="status"
              defaultValue={status}
              aria-label="Status"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm md:col-span-2"
            >
              <option value="">Any status</option>
              {TICKET_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TICKET_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <select
              name="priority"
              defaultValue={priority}
              aria-label="Priority"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm md:col-span-2"
            >
              <option value="">Any priority</option>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TICKET_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
            <select
              name="category"
              defaultValue={category}
              aria-label="Category"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm md:col-span-2"
            >
              <option value="">Any category</option>
              {TICKET_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2 md:col-span-2">
              <Button type="submit" className="flex-1">
                Filter
              </Button>
              {hasFilters ? (
                <Button asChild variant="outline" type="button">
                  <Link href="/admin/support">Reset</Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <LifeBuoy className="mx-auto h-8 w-8 text-muted-foreground/60" aria-hidden />
            <p className="mt-3 text-sm font-medium">
              {hasFilters ? "No tickets match these filters" : "No support tickets yet"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {hasFilters
                ? "Try clearing the search or choosing a different status."
                : "Customer reports from the Support Center will appear here."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const overdue = isTicketOverdue(t);
            const deadline = ticketSlaDeadline(t);
            const closed = t.status === "resolved" || t.status === "closed";
            return (
              <Link
                key={t.id}
                href={`/admin/support/${t.id}`}
                className="block rounded-xl border bg-card p-4 shadow-sm transition hover:border-primary/40 hover:shadow-md"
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
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize",
                      PRIORITY_TONE[t.priority] || PRIORITY_TONE.normal,
                    )}
                  >
                    {TICKET_PRIORITY_LABELS[t.priority] || t.priority}
                  </span>
                  {overdue ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                      <AlertTriangle className="h-3 w-3" aria-hidden />
                      Overdue
                    </span>
                  ) : null}
                  <span className="ml-auto text-[11px] text-muted-foreground">
                    {t._count.messages} message{t._count.messages === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="mt-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{t.subject}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="h-3 w-3" aria-hidden />
                        {t.customer?.name || "Customer"} · {t.customer?.email}
                      </span>
                      <span>{TICKET_CATEGORY_LABELS[t.category] || t.category}</span>
                      {t.order ? <span>Order {t.order.code}</span> : null}
                      {t.assignedTo ? (
                        <span className="font-medium text-foreground/80">
                          Assigned: {t.assignedTo}
                        </span>
                      ) : (
                        <span>Unassigned</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden />
                    Updated {new Date(t.updatedAt).toLocaleString()}
                  </span>
                  {!closed && deadline ? (
                    <span className={overdue ? "font-semibold text-red-700" : ""}>
                      Response target {deadline.toLocaleString()}
                    </span>
                  ) : t.resolvedAt ? (
                    <span>Resolved {new Date(t.resolvedAt).toLocaleString()}</span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
