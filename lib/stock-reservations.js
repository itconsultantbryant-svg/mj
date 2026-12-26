/**
 * Order stock reservations.
 *
 * Unpaid orders hold stock instead of permanently consuming it:
 *  - checkout atomically decrements stock and writes a `held` reservation,
 *  - payment confirmation marks it `consumed`,
 *  - failed/cancelled/expired payments restore the stock and mark it `released`.
 *
 * Every transition is guarded by a conditional update so webhook retries,
 * customer cancellation and the expiry sweep can never release twice.
 */

import { prisma } from "@/lib/prisma";

const ONLINE_METHODS = new Set([
  "winlib_card",
  "mtn_mobile_money",
  "orange_money",
  "stripe",
  "paypal",
]);

function positiveMinutes(value, fallback) {
  const raw = Number(value);
  return Number.isFinite(raw) && raw >= 5 ? Math.min(raw, 60 * 24 * 30) : fallback;
}

export function reservationTtlMinutes() {
  return positiveMinutes(process.env.STOCK_RESERVATION_MINUTES, 30);
}

/**
 * How long stock is held for a given payment method. Online payments get a
 * short window; bank transfer and COD get longer holds because settlement is
 * offline. Offline holds that lapse only release stock — the order stays open.
 */
export function reservationTtlForMethod(method) {
  if (method === "cod") {
    return positiveMinutes(process.env.STOCK_RESERVATION_COD_MINUTES, 7 * 24 * 60);
  }
  if (method === "bank") {
    return positiveMinutes(process.env.STOCK_RESERVATION_BANK_MINUTES, 24 * 60);
  }
  return reservationTtlMinutes();
}

function expiryFromNow(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

/**
 * Atomically decrement stock for order lines and create their reservations.
 * Throws INSUFFICIENT_STOCK if any line cannot be fully covered at that moment
 * (protects against two customers checking out the last unit concurrently).
 *
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{
 *   orderId: string;
 *   lines: Array<{ productId: string; variantId?: string | null; quantity: number }>;
 *   consume?: boolean;
 *   ttlMinutes?: number;
 * }} input
 */
export async function reserveOrderStock(tx, { orderId, lines, consume = false, ttlMinutes }) {
  const expiresAt = expiryFromNow(ttlMinutes || reservationTtlMinutes());
  for (const line of lines) {
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("INSUFFICIENT_STOCK");
    }

    if (line.variantId) {
      const updated = await tx.productVariant.updateMany({
        where: { id: line.variantId, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
    } else {
      const updated = await tx.product.updateMany({
        where: { id: line.productId, stockQuantity: { gte: quantity } },
        data: { stockQuantity: { decrement: quantity } },
      });
      if (updated.count !== 1) throw new Error("INSUFFICIENT_STOCK");
    }

    await tx.stockReservation.create({
      data: {
        orderId,
        productId: line.productId,
        variantId: line.variantId || null,
        quantity,
        status: consume ? "consumed" : "held",
        expiresAt,
        consumedAt: consume ? new Date() : null,
      },
    });
  }
  return expiresAt;
}

/**
 * Restore stock for the given held reservation rows. Each row is claimed with
 * a conditional update before stock is incremented, so concurrent releases
 * (e.g. cancel + expiry sweep) restore at most once.
 *
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {Array<{ id: string; productId: string; variantId: string | null; quantity: number }>} rows
 */
async function releaseRows(tx, rows) {
  let released = 0;
  for (const row of rows) {
    const claimed = await tx.stockReservation.updateMany({
      where: { id: row.id, status: "held" },
      data: { status: "released", releasedAt: new Date() },
    });
    if (claimed.count !== 1) continue;

    if (row.variantId) {
      await tx.productVariant.updateMany({
        where: { id: row.variantId },
        data: { stock: { increment: row.quantity } },
      });
    } else {
      await tx.product.updateMany({
        where: { id: row.productId },
        data: { stockQuantity: { increment: row.quantity } },
      });
    }
    released += 1;
  }
  return released;
}

/** Release every still-held reservation for an order. Returns rows released. */
export async function releaseOrderReservations(tx, orderId) {
  const held = await tx.stockReservation.findMany({
    where: { orderId, status: "held" },
    select: { id: true, productId: true, variantId: true, quantity: true },
  });
  if (held.length === 0) return 0;
  return releaseRows(tx, held);
}

/** Mark held reservations as consumed once payment is confirmed. */
export async function consumeOrderReservations(tx, orderId) {
  const result = await tx.stockReservation.updateMany({
    where: { orderId, status: "held" },
    data: { status: "consumed", consumedAt: new Date() },
  });
  return result.count;
}

/**
 * Make sure an unpaid order currently holds stock before starting/confirming a
 * payment from the order page. If the hold expired or was released after a
 * failed attempt, re-reserve the items (throwing INSUFFICIENT_STOCK if they
 * sold out in the meantime). Legacy orders created before reservations existed
 * have no reservation rows and are left untouched.
 *
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} orderId
 * @param {{ consume?: boolean }} [options]
 */
export async function ensureOrderStockReserved(tx, orderId, { consume = true } = {}) {
  const rows = await tx.stockReservation.findMany({
    where: { orderId },
    select: {
      id: true,
      productId: true,
      variantId: true,
      quantity: true,
      status: true,
      expiresAt: true,
    },
  });
  if (rows.length === 0) return { legacy: true, reserved: false };

  const now = Date.now();
  const active = rows.filter((r) => r.status === "held" && r.expiresAt.getTime() > now);
  const expired = rows.filter((r) => r.status === "held" && r.expiresAt.getTime() <= now);
  const consumed = rows.filter((r) => r.status === "consumed");

  if (consumed.length > 0 && active.length === 0) {
    return { alreadyConsumed: true, reserved: false };
  }

  if (expired.length > 0) await releaseRows(tx, expired);

  if (active.length > 0) {
    // Active hold covers the order; verify it wasn't partial.
    const items = await tx.orderItem.findMany({
      where: { orderId },
      select: { productId: true, variantId: true, quantity: true },
    });
    const heldQty = new Map();
    for (const r of active) {
      const key = `${r.productId}:${r.variantId || ""}`;
      heldQty.set(key, (heldQty.get(key) || 0) + r.quantity);
    }
    const covered = items.every(
      (item) => (heldQty.get(`${item.productId}:${item.variantId || ""}`) || 0) >= item.quantity,
    );
    if (covered) {
      if (consume) await consumeOrderReservations(tx, orderId);
      return { reserved: false, consumed: consume };
    }
    await releaseRows(tx, active);
  }

  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { productId: true, variantId: true, quantity: true },
  });
  if (items.length === 0) return { reserved: false };
  await reserveOrderStock(tx, { orderId, lines: items, consume });
  return { reserved: true, consumed: consume };
}

/**
 * Sweep expired holds: restore stock, expire still-unpaid orders, and fail
 * their pending payment attempts. Paid orders are consumed instead (in case a
 * confirmation path missed it).
 */
export async function releaseExpiredReservations({ limit = 25 } = {}) {
  const stale = await prisma.stockReservation.findMany({
    where: { status: "held", expiresAt: { lt: new Date() } },
    select: { orderId: true },
    distinct: ["orderId"],
    take: limit,
  });
  if (stale.length === 0) return { orders: 0, expired: 0, released: 0 };

  let expired = 0;
  let released = 0;
  for (const { orderId } of stale) {
    try {
      const outcome = await prisma.$transaction(
        async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            select: { id: true, code: true, paymentStatus: true, orderStatus: true, paymentMethod: true },
          });
          if (!order) return { released: 0, expired: false };

          if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
            await consumeOrderReservations(tx, orderId);
            return { released: 0, expired: false };
          }

          const count = await releaseOrderReservations(tx, orderId);

          // Online payments expire and cancel when their hold lapses. Bank
          // transfer and COD are settled offline, so they only lose the stock
          // hold and stay open for payment/fulfilment.
          if (
            ONLINE_METHODS.has(order.paymentMethod) &&
            order.paymentStatus === "pending" &&
            !["cancelled", "delivered", "completed"].includes(order.orderStatus)
          ) {
            await tx.order.update({
              where: { id: orderId },
              data: { paymentStatus: "expired", orderStatus: "cancelled" },
            });
            await tx.orderStatusHistory.create({
              data: {
                orderId,
                status: "cancelled",
                comment: "Payment window expired — held stock released",
                createdBy: "stock-expiry",
              },
            });
            await tx.transaction.updateMany({
              where: { orderId, status: "pending" },
              data: { status: "expired" },
            });
            await tx.financialRecord.updateMany({
              where: { orderId, type: "receivable", status: "pending" },
              data: { status: "failed", note: "Payment window expired; held stock released." },
            });
            return { released: count, expired: true };
          }

          if (count > 0) {
            await tx.orderStatusHistory.create({
              data: {
                orderId,
                status: order.orderStatus,
                comment: "Stock hold lapsed — order remains open for offline payment",
                createdBy: "stock-expiry",
              },
            });
          }

          return { released: count, expired: false };
        },
        { timeout: 20000 },
      );
      released += outcome.released;
      if (outcome.expired) expired += 1;
    } catch (error) {
      console.error("[stock-reservations] expiry failed", orderId, error);
    }
  }
  return { orders: stale.length, expired, released };
}
