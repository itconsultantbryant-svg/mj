import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { adminSupportTicketPatchSchema } from "@/lib/validators/support";
import {
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  parseAttachments,
} from "@/lib/support-tickets";
import { notify } from "@/lib/notify";

export const dynamic = "force-dynamic";

/** Full admin ticket view, including internal notes. */
export async function GET(_request, context) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: context.params.id },
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      order: { select: { id: true, code: true, total: true, orderStatus: true, paymentStatus: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!ticket) return jsonError("Ticket not found", [], 404);

  return jsonSuccess({
    ...ticket,
    categoryLabel: TICKET_CATEGORY_LABELS[ticket.category] || ticket.category,
    messages: ticket.messages.map((m) => ({ ...m, attachments: parseAttachments(m.attachments) })),
  });
}

/** Update status, priority, assignment, or resolution with an audit trail. */
export async function PATCH(request, context) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = adminSupportTicketPatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Invalid update", parsed.error.flatten().fieldErrors, 422);
  }

  const id = context.params.id;
  const existing = await prisma.supportTicket.findUnique({
    where: { id },
    select: {
      id: true,
      reference: true,
      customerId: true,
      status: true,
      priority: true,
      assignedTo: true,
      resolution: true,
      resolvedAt: true,
      closedAt: true,
    },
  });
  if (!existing) return jsonError("Ticket not found", [], 404);

  const input = parsed.data;
  /** @type {import("@prisma/client").Prisma.SupportTicketUpdateInput} */
  const data = {};

  const nextStatus = input.status;
  const statusChanged = nextStatus !== undefined && nextStatus !== existing.status;
  const nextPriority = input.priority;
  const priorityChanged = nextPriority !== undefined && nextPriority !== existing.priority;

  const nextResolution =
    input.resolution !== undefined
      ? input.resolution?.trim() || null
      : existing.resolution;
  const resolutionChanged =
    input.resolution !== undefined && (nextResolution || "") !== (existing.resolution || "");

  const finalStatus = nextStatus !== undefined ? nextStatus : existing.status;
  if ((finalStatus === "resolved" || finalStatus === "closed") && !nextResolution) {
    return jsonError("Add a resolution summary before resolving or closing the ticket", [], 422);
  }

  if (statusChanged) {
    data.status = nextStatus;
    if (nextStatus === "resolved") {
      data.resolvedAt = new Date();
      data.closedAt = null;
    } else if (nextStatus === "closed") {
      data.closedAt = new Date();
      data.resolvedAt = existing.resolvedAt || new Date();
    } else {
      data.resolvedAt = null;
      data.closedAt = null;
    }
  }
  if (priorityChanged) data.priority = nextPriority;

  let assignmentChanged = false;
  if (input.assignedTo !== undefined) {
    const nextAssigned = input.assignedTo?.trim() || null;
    assignmentChanged = nextAssigned !== (existing.assignedTo || null);
    if (assignmentChanged) data.assignedTo = nextAssigned;
  }
  if (resolutionChanged) data.resolution = nextResolution;

  const changes = [];
  if (statusChanged) {
    changes.push(
      `Status: ${TICKET_STATUS_LABELS[existing.status] || existing.status} → ${
        TICKET_STATUS_LABELS[nextStatus] || nextStatus
      }`,
    );
  }
  if (priorityChanged) {
    changes.push(
      `Priority: ${TICKET_PRIORITY_LABELS[existing.priority] || existing.priority} → ${
        TICKET_PRIORITY_LABELS[nextPriority] || nextPriority
      }`,
    );
  }
  if (assignmentChanged) {
    changes.push(data.assignedTo ? `Assigned to ${data.assignedTo}` : "Assignment cleared");
  }
  if (resolutionChanged) changes.push("Resolution summary updated");

  if (Object.keys(data).length === 0) {
    return jsonSuccess({ ...existing, unchanged: true });
  }

  const adminName = gate.session.user.name || gate.session.user.email || "Support";
  const customerVisible = statusChanged || priorityChanged;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.update({
        where: { id },
        data,
        select: {
          id: true,
          reference: true,
          status: true,
          priority: true,
          assignedTo: true,
          resolution: true,
          resolvedAt: true,
          closedAt: true,
          satisfactionRating: true,
          updatedAt: true,
        },
      });
      if (changes.length) {
        await tx.supportTicketMessage.create({
          data: {
            ticketId: id,
            authorRole: "system",
            authorName: adminName,
            body: changes.join(" · "),
            isInternal: !customerVisible,
          },
        });
      }
      return ticket;
    });

    if (statusChanged) {
      const ref = existing.reference;
      let message = `Your support ticket ${ref} is now ${TICKET_STATUS_LABELS[nextStatus] || nextStatus}.`;
      if (nextStatus === "resolved" && nextResolution) {
        message = `Your support ticket ${ref} was resolved: ${nextResolution.slice(0, 220)}`;
      } else if (nextStatus === "waiting_customer") {
        message = `Support is waiting for your response on ticket ${ref}.`;
      } else if (nextStatus === "closed") {
        message = `Support ticket ${ref} has been closed.`;
      }
      await notify({
        customerId: existing.customerId,
        title: `Support update — ${ref}`,
        message,
        type: nextStatus === "resolved" || nextStatus === "closed" ? "success" : "info",
        link: `/dashboard/support/${existing.id}`,
      }).catch(() => {});
    }

    return jsonSuccess(updated);
  } catch (error) {
    console.error("[admin/support-tickets] patch", error);
    return jsonError("Could not update support ticket", [], 500);
  }
}
