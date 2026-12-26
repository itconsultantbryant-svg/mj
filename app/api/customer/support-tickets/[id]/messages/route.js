import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { sanitizeAttachments, parseAttachments } from "@/lib/support-tickets";
import { supportMessageSchema } from "@/lib/validators/support";

export const dynamic = "force-dynamic";

/** Customer reply on their own ticket. Replying reopens waiting/resolved tickets. */
export async function POST(request, context) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const parsed = supportMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Write a message before sending", parsed.error.flatten().fieldErrors, 422);
  }

  const customerId = gate.session.user.id;
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: context.params.id, customerId },
    select: { id: true, reference: true, status: true },
  });
  if (!ticket) return jsonError("Ticket not found", [], 404);
  if (ticket.status === "closed") {
    return jsonError("This ticket is closed. Open a new ticket if you need more help.", [], 409);
  }

  const attachments = sanitizeAttachments(parsed.data.attachments);
  const attachmentJson = attachments.length ? JSON.stringify(attachments) : null;
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { name: true, email: true },
  });
  const authorName = customer?.name || customer?.email || "Customer";

  const nextStatus =
    ticket.status === "waiting_customer" || ticket.status === "resolved" || ticket.status === "closed"
      ? "open"
      : ticket.status;

  const result = await prisma.$transaction(async (tx) => {
    const message = await tx.supportTicketMessage.create({
      data: {
        ticketId: ticket.id,
        authorRole: "customer",
        authorName,
        body: parsed.data.body,
        attachments: attachmentJson,
        isInternal: false,
      },
      select: {
        id: true,
        authorRole: true,
        authorName: true,
        body: true,
        attachments: true,
        createdAt: true,
      },
    });
    await tx.supportTicket.update({
      where: { id: ticket.id },
      data: {
        status: nextStatus,
        ...(ticket.status === "resolved" ? { resolvedAt: null, closedAt: null } : {}),
      },
    });
    return message;
  });

  return jsonSuccess(
    {
      message: { ...result, attachments: parseAttachments(result.attachments) },
      status: nextStatus,
      reference: ticket.reference,
    },
    {},
    201,
  );
}
