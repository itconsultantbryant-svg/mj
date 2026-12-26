import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { supportMessageSchema } from "@/lib/validators/support";
import { parseAttachments, sanitizeAttachments } from "@/lib/support-tickets";
import { notify } from "@/lib/notify";

export const dynamic = "force-dynamic";

/**
 * Add an admin reply (public, notifies customer, moves ticket to
 * waiting_customer) or an internal note (never visible to the customer).
 */
export async function POST(request, context) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = supportMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Write a message before sending", parsed.error.flatten().fieldErrors, 422);
  }

  const id = context.params.id;
  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    select: { id: true, reference: true, status: true, customerId: true },
  });
  if (!ticket) return jsonError("Ticket not found", [], 404);

  const isInternal = Boolean(parsed.data.isInternal);
  if (ticket.status === "closed" && !isInternal) {
    return jsonError("This ticket is closed. Reopen it before replying to the customer.", [], 409);
  }

  const attachments = sanitizeAttachments(parsed.data.attachments);
  const attachmentJson = attachments.length ? JSON.stringify(attachments) : null;
  const adminName = gate.session.user.name || gate.session.user.email || "Support";
  const nextStatus = isInternal ? ticket.status : "waiting_customer";
  const reopening = !isInternal && (ticket.status === "resolved" || ticket.status === "closed");

  try {
    const result = await prisma.$transaction(async (tx) => {
      const message = await tx.supportTicketMessage.create({
        data: {
          ticketId: ticket.id,
          authorRole: "support",
          authorName: adminName,
          body: parsed.data.body,
          attachments: attachmentJson,
          isInternal,
        },
        select: {
          id: true,
          authorRole: true,
          authorName: true,
          body: true,
          attachments: true,
          isInternal: true,
          createdAt: true,
        },
      });
      const updated = await tx.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: nextStatus,
          ...(reopening ? { resolvedAt: null, closedAt: null } : {}),
        },
        select: { id: true, reference: true, status: true },
      });
      return { message, updated };
    });

    if (!isInternal) {
      const preview = parsed.data.body.replace(/\s+/g, " ").trim().slice(0, 180);
      await notify({
        customerId: ticket.customerId,
        title: `Support replied — ${ticket.reference}`,
        message: `${adminName}: ${preview}${parsed.data.body.length > 180 ? "…" : ""}`,
        type: "info",
        link: `/dashboard/support/${ticket.id}`,
      }).catch(() => {});
    }

    return jsonSuccess(
      {
        message: {
          ...result.message,
          attachments: parseAttachments(result.message.attachments),
        },
        status: result.updated.status,
      },
      {},
      201,
    );
  } catch (error) {
    console.error("[admin/support-tickets] message", error);
    return jsonError("Could not add the message", [], 500);
  }
}
