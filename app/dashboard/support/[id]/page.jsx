import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SupportTicketView } from "@/components/customer/support-ticket-view";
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

export default async function CustomerSupportTicketPage({ params }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const ticket = await prisma.supportTicket.findFirst({
    where: { id: params.id, customerId: session.user.id },
    include: {
      order: { select: { id: true, code: true, total: true } },
      messages: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
      },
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
    attachments: parseAttachments(ticket.attachments),
    resolution: ticket.resolution,
    satisfactionRating: ticket.satisfactionRating,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
    closedAt: ticket.closedAt ? ticket.closedAt.toISOString() : null,
    order: ticket.order
      ? { id: ticket.order.id, code: ticket.order.code, total: ticket.order.total }
      : null,
    messages: ticket.messages.map((m) => ({
      id: m.id,
      authorRole: m.authorRole,
      authorName: m.authorName,
      body: m.body,
      attachments: parseAttachments(m.attachments),
      isInternal: false,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  return <SupportTicketView initial={initial} />;
}
