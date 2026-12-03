import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { verifyPaymentHandoff } from "@/lib/chat/checkout";

export const dynamic = "force-dynamic";

const statusSchema = z
  .object({
    orderCode: z.string().min(3).optional(),
    orderId: z.string().min(3).optional(),
    handoffToken: z.string().optional(),
  })
  .refine((data) => data.orderCode || data.orderId, {
    message: "Provide an order code or order id",
  });

/**
 * Order status for the assistant. Access is limited to the visitor who
 * created the order through chat, the signed payment handoff, or the signed-in
 * customer who owns it.
 */
export async function POST(request) {
  try {
    const session = await auth();
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", [], 400);
    }
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid request", parsed.error.flatten().fieldErrors, 422);
    }
    const { orderCode, orderId, handoffToken } = parsed.data;

    const customerId = session?.user?.role === "customer" ? session.user.id : null;
    if (visitorKey) await resolveVisitor(visitorKey, customerId);

    const orderWhere = orderId ? { id: orderId } : { code: orderCode };
    const order = await prisma.order.findUnique({
      where: orderWhere,
      include: {
        statusHistory: { orderBy: { createdAt: "asc" } },
        deliveryCompany: { select: { name: true, phone: true } },
        deliveryAssignments: {
          orderBy: { updatedAt: "desc" },
          select: {
            status: true,
            deliveryFee: true,
            pickedUpAt: true,
            deliveredAt: true,
            etaMinutes: true,
          },
        },
      },
    });
    if (!order) return jsonError("Order not found", [], 404);

    const intent = visitorKey
      ? await prisma.chatCheckoutIntent.findFirst({
          where: {
            visitorKey,
            ...(orderId ? { orderId } : { orderCode }),
          },
        })
      : null;
    const handoffOk = handoffToken
      ? verifyPaymentHandoff({
          orderId: order.id,
          orderCode: order.code,
          visitorKey: visitorKey || "",
        }, handoffToken)
      : false;

    const ownerOk = Boolean(customerId && order.customerId === customerId);
    if (!intent && !ownerOk && !handoffOk) {
      return jsonError("You don't have access to this order", [], 403);
    }

    const rawTrackingId = order.trackingId?.trim();
    const carrierLink =
      rawTrackingId && /^https?:\/\//i.test(rawTrackingId) ? rawTrackingId : null;

    return jsonSuccess({
      code: order.code,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      isPickup: order.isPickup,
      total: order.total,
      currency: "USD",
      placedAt: order.createdAt,
      updatedAt: order.updatedAt,
      delivery: {
        company: order.deliveryCompany?.name || null,
        phone: order.deliveryCompany?.phone || null,
        speed: order.deliverySpeed,
        fee: order.deliveryFee,
        county: order.county,
        trackingId: rawTrackingId || null,
        carrierLink,
        assignments: order.deliveryAssignments,
      },
      timeline: order.statusHistory.map((entry) => ({
        status: entry.status,
        comment: entry.comment,
        at: entry.createdAt,
      })),
      invoiceUrl: ownerOk ? `/dashboard/orders/${order.id}/invoice` : null,
      trackingUrl: `/track-order?code=${encodeURIComponent(order.code)}`,
    });
  } catch (error) {
    console.error("[chat/orders/status]", error);
    return jsonError("Could not load order status", [], 500);
  }
}
