import { prisma } from "@/lib/prisma";
import { recordSettledPayment } from "@/lib/finance";
import { alertCustomer, formatOrderSms } from "@/lib/marketplace-notify";
import {
  consumeOrderReservations,
  releaseOrderReservations,
} from "@/lib/stock-reservations";

/** Map checkout payment methods to Winlib providers. */
export function winlibProviderForMethod(method) {
  if (method === "mtn_mobile_money") return "mtn";
  if (method === "orange_money") return "orange";
  if (method === "winlib_card") return "stripe";
  return null;
}

export function winlibMethodLabel(provider) {
  if (provider === "mtn") return "MTN Mobile Money";
  if (provider === "orange") return "Orange Money";
  if (provider === "stripe") return "card";
  return "payment";
}

/**
 * Mark an order paid after a verified Winlib status/webhook. Safe to call more
 * than once: the order transition and receipt are idempotent.
 *
 * @param {{ orderId: string; reference: string; provider: string; amountCents?: number|null; currency?: string|null; source?: string; eventId?: string|null }} input
 */
export async function confirmWinlibOrder(input) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: {
      id: true,
      code: true,
      total: true,
      paymentMethod: true,
      paymentStatus: true,
      orderStatus: true,
      customerId: true,
    },
  });
  if (!order) return { ok: false, error: "order_not_found" };

  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
    return { ok: true, alreadyPaid: true, orderCode: order.code };
  }

  if (input.amountCents != null && Math.round(Number(order.total) * 100) !== Number(input.amountCents)) {
    return { ok: false, error: "amount_mismatch" };
  }
  if (input.currency && String(input.currency).toUpperCase() !== "USD") {
    return { ok: false, error: "currency_mismatch" };
  }

  const transition = await prisma.$transaction(async (tx) => {
    // Claim the order atomically so a status poll and a webhook arriving at
    // the same time cannot both write a receipt or notification.
    const claimed = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: { notIn: ["paid", "refunded"] } },
      data: { paymentStatus: "paid", orderStatus: "accepted" },
    });
    if (claimed.count === 0) return { alreadyPaid: true };

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: "accepted",
        comment: `Winlib ${winlibMethodLabel(input.provider)} payment confirmed${
          input.eventId ? ` (${input.eventId})` : ""
        }`,
        createdBy: input.source || "winlib",
      },
    });
    await tx.transaction.updateMany({
      where: { orderId: order.id, reference: input.reference },
      data: { status: "completed" },
    });
    await recordSettledPayment(tx, {
      orderId: order.id,
      code: order.code,
      total: order.total,
      paymentMethod: order.paymentMethod,
      reference: input.reference,
    });
    await consumeOrderReservations(tx, order.id);
    return { alreadyPaid: false };
  });

  if (transition.alreadyPaid) {
    return { ok: true, alreadyPaid: true, orderCode: order.code };
  }

  if (order.customerId) {
    try {
      await alertCustomer({
        customerId: order.customerId,
        orderId: order.id,
        title: "Payment received",
        message: `Payment for order ${order.code} was confirmed.`,
        smsBody: formatOrderSms(order.code, "Your payment was received."),
        type: "success",
        link: `/dashboard/orders/${order.id}`,
      });
    } catch (error) {
      console.error("[winlib] customer alert failed", error);
    }
  }

  return { ok: true, orderCode: order.code };
}

/**
 * @param {{ orderId: string; reference: string; reason?: string|null; eventId?: string|null }} input
 */
export async function failWinlibOrder(input) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    select: { id: true, code: true, paymentStatus: true, orderStatus: true },
  });
  if (!order) return { ok: false, error: "order_not_found" };
  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
    return { ok: true, ignored: true };
  }

  const reason = String(input.reason || "Payment was not completed").slice(0, 500);

  const transition = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: { notIn: ["paid", "refunded", "failed"] } },
      data: { paymentStatus: "failed" },
    });
    if (claimed.count === 0) return { skipped: true };

    await tx.transaction.updateMany({
      where: { orderId: order.id, reference: input.reference },
      data: { status: "failed" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: order.orderStatus,
        comment: `Winlib payment failed — ${reason}`,
        createdBy: input.eventId || "winlib",
      },
    });
    await tx.financialRecord.updateMany({
      where: { orderId: order.id, type: "receivable", status: "pending" },
      data: { status: "failed", note: `Provider declined payment: ${reason}` },
    });
    // Payment failed: restore reserved stock so it is not lost.
    await releaseOrderReservations(tx, order.id);
    return { skipped: false };
  });

  return { ok: true, orderCode: order.code, ignored: transition.skipped };
}

const WINLIB_TX_SELECT = {
  id: true,
  orderId: true,
  amount: true,
  currency: true,
  method: true,
  status: true,
  reference: true,
  meta: true,
  createdAt: true,
};

function parseMeta(transaction) {
  try {
    return transaction?.meta ? JSON.parse(transaction.meta) : {};
  } catch {
    return {};
  }
}

/**
 * Find the order + transaction linked to a Winlib payment.
 * Lookups can be by Winlib payment id (`reference`), by the merchant
 * `externalId` stored in metadata, or by the storefront order code.
 *
 * @param {{ reference?: string|null; externalId?: string|null; orderCode?: string|null }} [lookup]
 */
export async function findWinlibTransaction({ reference, externalId, orderCode } = {}) {
  /** @type {any} */
  let transaction = null;

  if (reference) {
    transaction = await prisma.transaction.findFirst({
      where: { reference: String(reference), type: "payment" },
      orderBy: { createdAt: "desc" },
      select: WINLIB_TX_SELECT,
    });
  }

  if (!transaction && externalId) {
    transaction = await prisma.transaction.findFirst({
      where: { type: "payment", meta: { contains: String(externalId) } },
      orderBy: { createdAt: "desc" },
      select: WINLIB_TX_SELECT,
    });
  }

  if (!transaction && orderCode) {
    const order = await prisma.order.findUnique({
      where: { code: String(orderCode) },
      select: { id: true, code: true, total: true, paymentStatus: true, customerId: true },
    });
    if (!order) return null;
    transaction = await prisma.transaction.findFirst({
      where: { orderId: order.id, type: "payment" },
      orderBy: { createdAt: "desc" },
      select: WINLIB_TX_SELECT,
    });
    if (!transaction) return null;
    const meta = parseMeta(transaction);
    if (meta.provider !== "winlib") return null;
    return { transaction, meta, order };
  }

  if (!transaction) return null;

  const meta = parseMeta(transaction);
  if (meta.provider !== "winlib") return null;

  const order = transaction.orderId
    ? await prisma.order.findUnique({
        where: { id: transaction.orderId },
        select: { id: true, code: true, total: true, paymentStatus: true, customerId: true },
      })
    : null;

  return { transaction, meta, order };
}
