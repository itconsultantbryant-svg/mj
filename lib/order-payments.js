import { prisma } from "@/lib/prisma";
import {
  createWinlibCollection,
  isWinlibConfigured,
  normalizeWinlibCollection,
  normalizeWinlibPhone,
  waitForWinlibCollection,
} from "@/lib/winlib";
import { confirmWinlibOrder, failWinlibOrder } from "@/lib/winlib-payments";
import { WalletError } from "@/lib/wallet";
import { ensureOrderStockReserved } from "@/lib/stock-reservations";

/** Payment methods that can settle an existing order online. */
export const ORDER_ONLINE_METHODS = ["mtn_mobile_money", "orange_money", "winlib_card"];

export function winlibProviderForOrderMethod(method) {
  if (method === "orange_money") return "orange";
  if (method === "winlib_card") return "stripe";
  if (method === "mtn_mobile_money") return "mtn";
  return null;
}

export function orderMethodLabel(method) {
  if (method === "orange_money") return "Orange Money";
  if (method === "winlib_card") return "card";
  if (method === "mtn_mobile_money") return "MTN Mobile Money";
  return "wallet";
}

function approvalHint(method) {
  return method === "orange_money"
    ? "*144# or the Orange Money app"
    : "*156# or the MTN MoMo app";
}

/**
 * Start a Winlib collection for an order that is still unpaid (for example a
 * bank-transfer order the customer now wants to settle by card).
 *
 * @param {{ order: { id: string; code: string; total: number; paymentStatus: string; orderStatus: string; shippingAddress?: string|null }; method: string; phone?: string|null; customerId: string }} input
 */
export async function startWinlibOrderPayment({ order, method, phone, customerId }) {
  if (!ORDER_ONLINE_METHODS.includes(method)) {
    throw new WalletError("Choose a supported payment method");
  }
  if (!isWinlibConfigured()) {
    throw new WalletError("Online payments are not configured on this store", 503);
  }
  if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
    throw new WalletError("This order is already paid", 409);
  }
  if (order.orderStatus === "cancelled") {
    throw new WalletError("This order was cancelled", 409);
  }

  // Ensure the order holds stock again if its original reservation expired or
  // was released after an earlier failed payment attempt.
  try {
    await prisma.$transaction(async (tx) => {
      await ensureOrderStockReserved(tx, order.id, { consume: false });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
      throw new WalletError("Some items in this order are no longer in stock", 409);
    }
    throw error;
  }

  const provider = winlibProviderForOrderMethod(method);
  if (!provider) throw new WalletError("Unsupported payment method");

  if (provider !== "stripe" && !normalizeWinlibPhone(phone)) {
    throw new WalletError("Enter a valid Liberian mobile money number");
  }

  const externalId = `PAY-${order.code}-${provider}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const created = normalizeWinlibCollection(
    await createWinlibCollection({
      provider,
      amount: order.total,
      currency: "USD",
      externalId,
      phone: provider === "stripe" ? null : phone,
    }),
  );
  if (!created.id) throw new WalletError("The payment could not be started", 502);

  const settled = await waitForWinlibCollection(provider, created.id, {
    attempts: 5,
    delayMs: 800,
    wantClientSecret: provider === "stripe",
  });

  await prisma.transaction.create({
    data: {
      orderId: order.id,
      customerId,
      type: "payment",
      method,
      amount: order.total,
      currency: "USD",
      status: settled.status === "succeeded" ? "completed" : "pending",
      reference: created.id,
      meta: JSON.stringify({
        provider: "winlib",
        winlibProvider: provider,
        externalId,
        status: settled.status,
        phone: provider === "stripe" ? null : phone || null,
      }),
    },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentMethod: method, trackingId: created.id },
  });

  if (settled.status === "succeeded") {
    const confirmed = await confirmWinlibOrder({
      orderId: order.id,
      reference: created.id,
      provider,
      amountCents: Math.round(Number(order.total) * 100),
      currency: "USD",
      source: "customer-order-pay",
    });
    if (!confirmed.ok) throw new WalletError("Payment confirmed but the order could not be updated", 502);
    return {
      paid: true,
      status: "succeeded",
      paymentStatus: "paid",
      reference: created.id,
      provider: orderMethodLabel(method),
      instructions: `${orderMethodLabel(method)} payment received.`,
    };
  }

  if (settled.status === "failed") {
    await failWinlibOrder({
      orderId: order.id,
      reference: created.id,
      reason: settled.failureCode || "Provider declined the payment",
      eventId: "customer-order-pay",
    });
    return {
      failed: true,
      status: "failed",
      paymentStatus: "failed",
      reference: created.id,
      provider: orderMethodLabel(method),
      instructions: `${orderMethodLabel(method)} declined the payment. Try another method.`,
    };
  }

  return {
    pending: true,
    status: settled.status || "pending",
    paymentStatus: "pending",
    reference: created.id,
    provider: orderMethodLabel(method),
    providerStatus: settled.status,
    clientSecret: provider === "stripe" ? settled.clientSecret : null,
    publishableKey: provider === "stripe" ? settled.publishableKey : null,
    instructions:
      provider === "stripe"
        ? `Confirm the $${Number(order.total).toFixed(2)} card payment to complete your order.`
        : `Approve the $${Number(order.total).toFixed(2)} ${orderMethodLabel(method)} request on your phone. If no prompt appears, dial ${approvalHint(method)} and approve. This page confirms automatically.`,
  };
}
