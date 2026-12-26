import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { TICKET_CATEGORY_VALUES, TICKET_PRIORITIES, TICKET_STATUSES } from "@/lib/support-tickets";

export const dynamic = "force-dynamic";

/** Admin support queue with optional status, priority, category, and text filters. */
export async function GET(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") || "";
    const priority = url.searchParams.get("priority") || "";
    const category = url.searchParams.get("category") || "";
    const q = (url.searchParams.get("q") || "").trim();

    /** @type {import("@prisma/client").Prisma.SupportTicketWhereInput} */
    const where = {};
    if (TICKET_STATUSES.includes(status)) where.status = status;
    if (TICKET_PRIORITIES.includes(priority)) where.priority = priority;
    if (TICKET_CATEGORY_VALUES.includes(category)) where.category = category;
    if (q) {
      where.OR = [
        { reference: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
        { customer: { is: { name: { contains: q, mode: "insensitive" } } } },
        { customer: { is: { email: { contains: q, mode: "insensitive" } } } },
        { order: { is: { code: { contains: q, mode: "insensitive" } } } },
      ];
    }

    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      include: {
        customer: { select: { id: true, name: true, email: true } },
        order: { select: { id: true, code: true } },
        _count: { select: { messages: { where: { isInternal: false } } } },
      },
    });
    return jsonSuccess(tickets);
  } catch (error) {
    console.error("[admin/support-tickets] list", error);
    return jsonError("Could not load support tickets", [], 500);
  }
}
