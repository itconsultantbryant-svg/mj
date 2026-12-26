import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { notifyMany } from "@/lib/notify";
import { releaseOrderReservations } from "@/lib/stock-reservations";

export const dynamic = "force-dynamic";

const CANCELLABLE_STATUSES = new Set(["pending", "accepted"]);

export async function POST(_request, context) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  try {
    const { id } = context.params;
    const order = await prisma.order.findFirst({
      where: { id, customerId: gate.session.user.id },
      include: {
        items: {
          select: {
            id: true,
            productId: true,
            variantId: true,
            quantity: true,
            sellerId: true,
            name: true,
          },
        },
      },
    });
    if (!order) return jsonError("Order not found", [], 404);

    if (!CANCELLABLE_STATUSES.has(order.orderStatus)) {
      return jsonError("This order can no longer be cancelled", [], 400);
    }

    if (order.paymentStatus === "paid") {
      return jsonError("Paid orders must be cancelled by support; request a refund instead", [], 400);
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          orderStatus: { in: ["pending", "accepted"] },
          paymentStatus: { notIn: ["paid", "refunded"] },
        },
        data: {
          orderStatus: "cancelled",
          paymentStatus: order.paymentStatus === "pending" ? "cancelled" : order.paymentStatus,
        },
      });
      if (claimed.count !== 1) return false;

      // Restore stock from held reservations (idempotent, never double-restores).
      await releaseOrderReservations(tx, order.id);

      await tx.orderItem.updateMany({
        where: { orderId: order.id },
        data: { deliveryStatus: "cancelled" },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: "cancelled",
          comment: "Cancelled by customer — held stock released",
          createdBy: gate.session.user.email || gate.session.user.id,
        },
      });
      return true;
    });

    if (!cancelled) {
      return jsonError("This order can no longer be cancelled", [], 409);
    }

    const sellerIds = [...new Set(order.items.map((l) => l.sellerId).filter(Boolean))];
    if (sellerIds.length > 0) {
      await notifyMany({
        sellerIds,
        title: `Order ${order.code} cancelled`,
        message: `Customer cancelled the order before fulfillment.`,
        type: "warning",
        link: `/seller/orders/${order.id}`,
      });
    }

    return jsonSuccess({ cancelled: true });
  } catch (e) {
    console.error(e);
    return jsonError("Could not cancel order", [], 500);
  }
}
