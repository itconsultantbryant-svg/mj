/**
 * Support ticket constants and small shared helpers.
 *
 * Safe to import from both server routes and client components: no Node-only
 * APIs or secrets are referenced here.
 */

export const TICKET_CATEGORIES = [
  { value: "wrong_item", label: "Wrong or incomplete item", priority: "high" },
  { value: "missing_item", label: "Missing item from delivery", priority: "high" },
  { value: "damaged_item", label: "Damaged or defective item", priority: "normal" },
  { value: "non_delivery", label: "Order not delivered", priority: "high" },
  { value: "merchant_fraud", label: "Suspected merchant fraud", priority: "high" },
  { value: "payment_issue", label: "Incorrect or failed payment", priority: "high" },
  { value: "refund_issue", label: "Unresolved refund or return", priority: "normal" },
  { value: "account_issue", label: "Account or login help", priority: "normal" },
  { value: "other", label: "Something else", priority: "normal" },
];

export const TICKET_CATEGORY_VALUES = TICKET_CATEGORIES.map((c) => c.value);

/** @type {Record<string, string>} */
export const TICKET_CATEGORY_LABELS = Object.fromEntries(
  TICKET_CATEGORIES.map((c) => [c.value, c.label]),
);

export const TICKET_STATUSES = [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
];

/** @type {Record<string, string>} */
export const TICKET_STATUS_LABELS = {
  open: "Open",
  in_progress: "In progress",
  waiting_customer: "Waiting on you",
  resolved: "Resolved",
  closed: "Closed",
};

export const OPEN_TICKET_STATUSES = ["open", "in_progress", "waiting_customer"];
export const CLOSED_TICKET_STATUSES = ["resolved", "closed"];

export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"];

/** @type {Record<string, string>} */
export const TICKET_PRIORITY_LABELS = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

/** Response targets in hours, used only as an internal ops indicator. */
export const SLA_HOURS = {
  urgent: 4,
  high: 12,
  normal: 24,
  low: 48,
};

export const TICKET_MAX_ATTACHMENTS = 5;

/** Initial priority is derived from the complaint category, not customer choice. */
export function initialPriorityForCategory(category) {
  const match = TICKET_CATEGORIES.find((c) => c.value === category);
  return match?.priority || "normal";
}

/** Public ticket reference, e.g. MJ-SUP-7K2Q9D. */
export function generateTicketReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = new Uint8Array(6);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    for (const b of bytes) suffix += alphabet[b % alphabet.length];
  } else {
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `MJ-SUP-${suffix}`;
}

/**
 * When support first responded to the ticket (earliest non-internal support
 * message), or null if nobody has replied yet.
 * @param {Array<{ authorRole: string; isInternal?: boolean | null; createdAt: Date | string }>} [messages]
 */
export function firstSupportReplyAt(messages) {
  if (!Array.isArray(messages)) return null;
  let earliest = null;
  for (const msg of messages) {
    if (msg.authorRole !== "support" || msg.isInternal) continue;
    const time = new Date(msg.createdAt).getTime();
    if (!Number.isFinite(time)) continue;
    if (earliest == null || time < earliest) earliest = time;
  }
  return earliest == null ? null : new Date(earliest);
}

/**
 * SLA deadline for a ticket; resolved/closed tickets stop the clock.
 * @param {{ priority: string; createdAt: Date | string; resolvedAt?: Date | string | null; closedAt?: Date | string | null; status: string }} ticket
 */
export function ticketSlaDeadline(ticket) {
  if (ticket.status === "resolved" || ticket.status === "closed") {
    return ticket.resolvedAt || ticket.closedAt ? new Date(ticket.resolvedAt || ticket.closedAt) : null;
  }
  const hours = SLA_HOURS[ticket.priority] || SLA_HOURS.normal;
  return new Date(new Date(ticket.createdAt).getTime() + hours * 60 * 60 * 1000);
}

/** @param {{ priority: string; createdAt: Date | string; status: string }} ticket */
export function isTicketOverdue(ticket, now = Date.now()) {
  if (ticket.status === "resolved" || ticket.status === "closed") return false;
  const deadline = ticketSlaDeadline(ticket);
  return Boolean(deadline && deadline.getTime() < now);
}

/**
 * Keep only safe local upload paths (images uploaded via /api/upload), max 5.
 * @param {unknown} value
 * @returns {string[]}
 */
export function sanitizeAttachments(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const raw of value) {
    if (typeof raw !== "string") continue;
    const url = raw.trim();
    if (!url || url.length > 500 || url.includes("..")) continue;
    if (!/^\/(?:api\/media|uploads|products)\/[A-Za-z0-9._~%/-]+$/.test(url)) continue;
    if (!out.includes(url)) out.push(url);
    if (out.length >= TICKET_MAX_ATTACHMENTS) break;
  }
  return out;
}

/** @param {string | null | undefined} value */
export function parseAttachments(value) {
  if (!value) return [];
  try {
    return sanitizeAttachments(JSON.parse(value));
  } catch {
    return [];
  }
}
