import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { ticketRatingSchema } from "@/lib/validators/support";
import {
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  parseAttachments,
} from "@/lib/support-tickets";

export const dynamic = "force-dynamic";

/** Customer's own ticket with public conversation only. */
export async function GET(_request, context) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const ticket = await prisma.supportTicket.findFirst({
    where: { id: context.params.id, customerId: gate.session.user.id },
    include: {
      order: { select: { id: true, code: true, total: true } },
      messages: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          authorRole: true,
          authorName: true,
          body: true,
          attachments: true,
          createdAt: true,
        },
      },
    },
  });
  if (!ticket) return jsonError("Ticket not found", [], 404);

  return jsonSuccess({
    ...ticket,
    categoryLabel: TICKET_CATEGORY_LABELS[ticket.category] || ticket.category,
    priorityLabel: TICKET_PRIORITY_LABELS[ticket.priority] || ticket.priority,
    attachments: parseAttachments(ticket.attachments),
    messages: ticket.messages.map((m) => ({
      ...m,
      attachments: parseAttachments(m.attachments),
    })),
  });
}

/** Rate a resolved/closed ticket's resolution (1–5). */
export async function PATCH(request, context) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const parsed = ticketRatingSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Choose a rating from 1 to 5", [], 422);

  const ticket = await prisma.supportTicket.findFirst({
    where: { id: context.params.id, customerId: gate.session.user.id },
    select: { id: true, status: true },
  });
  if (!ticket) return jsonError("Ticket not found", [], 404);
  if (ticket.status !== "resolved" && ticket.status !== "closed") {
    return jsonError("You can rate the resolution once the ticket is resolved", [], 409);
  }

  const updated = await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: { satisfactionRating: parsed.data.satisfactionRating },
    select: { id: true, reference: true, satisfactionRating: true },
  });
  return jsonSuccess(updated);
}
