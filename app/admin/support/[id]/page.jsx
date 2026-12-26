import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminSupportTicketWorkspace } from "@/components/admin/admin-support-ticket-workspace";
import {
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  parseAttachments,
} from "@/lib/support-tickets";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: params.id },
    select: { reference: true },
  });
  return { title: ticket ? `Support ${ticket.reference}` : "Support ticket" };
}

export default async function AdminSupportTicketPage({ params }) {
  const session = await auth();
  if (session?.user?.role !== "admin") redirect("/admin/login");

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: params.id },
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      order: {
        select: {
          id: true,
          code: true,
          total: true,
          orderStatus: true,
          paymentStatus: true,
        },
      },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!ticket) notFound();

  const initial = {
    id: ticket.id,
    reference: ticket.reference,
    subject: ticket.subject,
    description: ticket.description,
    category: ticket.category,
    categoryLabel: TICKET_CATEGORY_LABELS[ticket.category] || ticket.category,
    status: ticket.status,
    priority: ticket.priority,
    priorityLabel: TICKET_PRIORITY_LABELS[ticket.priority] || ticket.priority,
    assignedTo: ticket.assignedTo,
    resolution: ticket.resolution,
    satisfactionRating: ticket.satisfactionRating,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
    closedAt: ticket.closedAt ? ticket.closedAt.toISOString() : null,
    customer: ticket.customer,
    order: ticket.order
      ? {
          id: ticket.order.id,
          code: ticket.order.code,
          total: ticket.order.total,
          orderStatus: ticket.order.orderStatus,
          paymentStatus: ticket.order.paymentStatus,
        }
      : null,
    messages: ticket.messages.map((m) => ({
      id: m.id,
      authorRole: m.authorRole,
      authorName: m.authorName,
      body: m.body,
      attachments: parseAttachments(m.attachments),
      isInternal: m.isInternal,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return <AdminSupportTicketWorkspace initial={initial} />;
}
