import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import {
  generateTicketReference,
  initialPriorityForCategory,
  sanitizeAttachments,
} from "@/lib/support-tickets";
import { createSupportTicketSchema } from "@/lib/validators/support";
import { notify } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Signed-in customer's own support tickets (internal notes excluded). */
export async function GET() {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const tickets = await prisma.supportTicket.findMany({
    where: { customerId: gate.session.user.id },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: {
      order: { select: { id: true, code: true } },
      messages: {
        where: { isInternal: false },
        orderBy: { createdAt: "desc" },
        take: 1,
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

  return jsonSuccess(tickets);
}

/** Open a new buyer-protection / support ticket with a unique reference. */
export async function POST(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const parsed = createSupportTicketSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Please check the ticket details", parsed.error.flatten().fieldErrors, 422);
  }

  const customerId = gate.session.user.id;
  const { category, subject, description } = parsed.data;
  const attachments = sanitizeAttachments(parsed.data.attachments);
  const orderId = parsed.data.orderId || null;

  try {
    let order = null;
    if (orderId) {
      order = await prisma.order.findFirst({
        where: { id: orderId, customerId },
        select: { id: true, code: true },
      });
      if (!order) return jsonError("Order not found", [], 404);
    }

    let reference = generateTicketReference();
    for (let i = 0; i < 6; i += 1) {
      const exists = await prisma.supportTicket.findUnique({
        where: { reference },
        select: { id: true },
      });
      if (!exists) break;
      reference = generateTicketReference();
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { name: true, email: true },
    });
    const authorName = customer?.name || customer?.email || "Customer";
    const attachmentJson = attachments.length ? JSON.stringify(attachments) : null;

    const ticket = await prisma.$transaction(async (tx) => {
      const created = await tx.supportTicket.create({
        data: {
          reference,
          customerId,
          orderId: order?.id || null,
          category,
          subject,
          description,
          attachments: attachmentJson,
          status: "open",
          priority: initialPriorityForCategory(category),
        },
        include: { order: { select: { id: true, code: true } } },
      });
      await tx.supportTicketMessage.create({
        data: {
          ticketId: created.id,
          authorRole: "customer",
          authorName,
          body: description,
          attachments: attachmentJson,
        },
      });
      return created;
    });

    await notify({
      customerId,
      title: `Support request ${ticket.reference}`,
      message: `We received your report: “${subject}”. Our support team will review it and reply here.`,
      type: "info",
      link: `/dashboard/support/${ticket.id}`,
    }).catch(() => {});

    return jsonSuccess(
      {
        id: ticket.id,
        reference: ticket.reference,
        subject: ticket.subject,
        category: ticket.category,
        status: ticket.status,
        priority: ticket.priority,
        order: ticket.order,
        createdAt: ticket.createdAt,
      },
      {},
      201,
    );
  } catch (error) {
    console.error("[customer/support-tickets] create", error);
    return jsonError("Could not create support ticket", [], 500);
  }
}
