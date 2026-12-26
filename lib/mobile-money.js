import { prisma } from "@/lib/prisma";
import { createFlutterwaveMobileMoneyCharge, isFlutterwaveConfigured } from "@/lib/flutterwave";
import {
  createWinlibCollection,
  getWinlibCollection,
  isWinlibConfigured,
  normalizeWinlibCollection,
  waitForWinlibCollection,
} from "@/lib/winlib";
import { confirmWinlibOrder, failWinlibOrder } from "@/lib/winlib-payments";
import { consumeOrderReservations, releaseOrderReservations } from "@/lib/stock-reservations";

const MOBILE_METHODS = ["orange_money", "mtn_mobile_money"];

export function isMobileMoneyMethod(method) {
  return MOBILE_METHODS.includes(method);
}

function makeReference(orderCode) {
  return `MM-${orderCode}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

function winlibProviderFor(method) {
  return method === "orange_money" ? "orange" : "mtn";
}

function approvalHint(method) {
  return method === "orange_money"
    ? "*144# or the Orange Money app"
    : "*156# or the MTN MoMo app";
}

/**
 * Start a pending mobile-money payment. Winlib is preferred when configured;
 * Flutterwave and manual confirmation remain as fallbacks.
 *
 * @param {{ orderId: string; orderCode: string; amount: number; method: string; customerId?: string | null; phone?: string | null }} input
 */
export async function initiateMobileMoneyPayment({
  orderId,
  orderCode,
  amount,
  method,
  customerId,
  phone,
  email,
  customerName,
}) {
  const provider = method === "orange_money" ? "Orange Money" : "MTN Mobile Money";

  if (isWinlibConfigured()) {
    const winlibProvider = winlibProviderFor(method);
    const reference = makeReference(orderCode);

    try {
      const created = normalizeWinlibCollection(
        await createWinlibCollection({
          provider: winlibProvider,
          amount,
          currency: "USD",
          externalId: reference,
          phone,
        }),
      );

      if (!created.id) {
        throw new Error("Winlib did not return a payment id");
      }

      const settled = created.status
        ? await waitForWinlibCollection(winlibProvider, created.id, {
            attempts: 5,
            delayMs: 1200,
          }).catch(() => created)
        : created;

      await prisma.transaction.create({
        data: {
          orderId,
          customerId,
          type: "payment",
          method,
          amount,
          status: settled.status === "succeeded" ? "completed" : "pending",
          reference: settled.id,
          meta: JSON.stringify({
            provider: "winlib",
            winlibProvider,
            externalId: reference,
            status: settled.status,
            failureCode: settled.failureCode,
            phone: phone || null,
          }),
        },
      });

      await prisma.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: settled.status === "succeeded" ? "paid" : "pending",
          trackingId: settled.id,
        },
      });

      if (settled.status === "succeeded") {
        await confirmWinlibOrder({
          orderId,
          reference: settled.id,
          provider: winlibProvider,
          amountCents: Math.round(Number(amount) * 100),
          currency: "USD",
          source: "winlib-create",
        });
        return {
          reference: settled.id,
          provider,
          pending: false,
          paid: true,
          winlib: true,
          providerStatus: settled.status,
          instructions: `${provider} payment received.`,
        };
      }

      if (settled.status === "failed") {
        await failWinlibOrder({
          orderId,
          reference: settled.id,
          reason: settled.failureCode || `${provider} declined the payment`,
          eventId: "winlib-create",
        }).catch(() => {});
        return {
          reference: settled.id,
          provider,
          pending: false,
          failed: true,
          winlib: true,
          providerStatus: settled.status,
          instructions: `${provider} declined the payment. Try again with another method.`,
        };
      }

      return {
        reference: settled.id,
        provider,
        pending: true,
        winlib: true,
        providerStatus: settled.status,
        instructions: `Approve the $${Number(amount).toFixed(2)} ${provider} request on ${phone}. If no prompt appears, dial ${approvalHint(method)} and approve. This page confirms automatically.`,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Payment provider unavailable";
      console.error("[mobile-money] Winlib payment failed to start", message);

      // Winlib is the live provider. Never silently fall back to a manual
      // reference when the live provider is configured but the request fails.
      await prisma.transaction.create({
        data: {
          orderId,
          customerId,
          type: "payment",
          method,
          amount,
          currency: "USD",
          status: "failed",
          reference,
          meta: JSON.stringify({
            provider: "winlib",
            winlibProvider,
            externalId: reference,
            status: "failed",
            error: message,
            phone: phone || null,
          }),
        },
      });
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: { paymentStatus: "failed", trackingId: reference },
        });
        await releaseOrderReservations(tx, orderId);
      });

      return {
        reference,
        provider,
        pending: false,
        failed: true,
        winlib: true,
        providerStatus: "failed",
        instructions: `We could not start the ${provider} request. Open your order to retry, or choose another payment method.`,
      };
    }
  }

  if (isFlutterwaveConfigured() && email && phone) {
    const flw = await createFlutterwaveMobileMoneyCharge({
      amount,
      email,
      phone,
      name: customerName || "Customer",
      orderCode,
      method,
    });
    if (flw.ok) {
      await prisma.transaction.create({
        data: {
          orderId,
          customerId,
          type: "payment",
          method,
          amount,
          status: "pending",
          reference: flw.txRef,
          meta: JSON.stringify({
            provider: "flutterwave",
            flwRef: flw.flwRef,
            paymentLink: flw.paymentLink,
          }),
        },
      });
      await prisma.order.update({
        where: { id: orderId },
        data: { paymentStatus: "pending", trackingId: flw.txRef },
      });
      return {
        reference: flw.txRef,
        provider,
        instructions: `Complete ${provider} payment securely via Flutterwave.`,
        pending: true,
        paymentLink: flw.paymentLink,
        viaFlutterwave: true,
      };
    }
  }

  const reference = makeReference(orderCode);

  await prisma.transaction.create({
    data: {
      orderId,
      customerId,
      type: "payment",
      method,
      amount,
      status: "pending",
      reference,
      meta: JSON.stringify({ provider, phone: phone || null, instructions: "awaiting_customer_approval" }),
    },
  });

  await prisma.order.update({
    where: { id: orderId },
    data: {
      paymentStatus: "pending",
      trackingId: reference,
    },
  });

  return {
    reference,
    provider,
    instructions: `Pay $${amount.toFixed(2)} via ${provider}. Use reference ${reference} on ${approvalHint(method)}. Your order will confirm once payment is received.`,
    pending: true,
  };
}

/**
 * Mark mobile-money transaction paid (webhook or admin confirm).
 * For Winlib payments the provider is asked to confirm the status first.
 * @param {string} reference
 */
export async function confirmMobileMoneyPayment(reference, { flwTransactionId } = {}) {
  if (flwTransactionId && isFlutterwaveConfigured()) {
    const { verifyFlutterwaveTransaction } = await import("@/lib/flutterwave");
    const verified = await verifyFlutterwaveTransaction(flwTransactionId);
    if (!verified.ok) return { ok: false, error: "verify_failed" };
    reference = verified.txRef || reference;
  }

  const txn = await prisma.transaction.findFirst({
    where: { reference, status: "pending", method: { in: MOBILE_METHODS } },
  });
  if (!txn?.orderId) return { ok: false, error: "not_found" };

  let meta = {};
  try {
    meta = txn.meta ? JSON.parse(txn.meta) : {};
  } catch {
    meta = {};
  }

  if (meta.provider === "winlib" && meta.winlibProvider) {
    let collection;
    try {
      collection = normalizeWinlibCollection(
        await getWinlibCollection(meta.winlibProvider, reference),
      );
    } catch (error) {
      console.error("[mobile-money] Winlib status check failed", error);
      return { ok: false, error: "status_unavailable" };
    }
    if (collection.status !== "succeeded") {
      return { ok: false, error: "not_succeeded", status: collection.status };
    }

    const confirmed = await confirmWinlibOrder({
      orderId: txn.orderId,
      reference,
      provider: meta.winlibProvider,
      amountCents: Math.round(Number(txn.amount) * 100),
      currency: "USD",
      source: "admin-confirm",
    });
    if (!confirmed.ok) return confirmed;
    return { ok: true, orderId: txn.orderId };
  }

  await prisma.$transaction(async (tx) => {
    await tx.transaction.update({
      where: { id: txn.id },
      data: { status: "completed" },
    });
    await tx.order.update({
      where: { id: txn.orderId },
      data: { paymentStatus: "paid", orderStatus: "accepted" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: txn.orderId,
        status: "accepted",
        comment: `${txn.method} payment confirmed (${reference})`,
        createdBy: "payment",
      },
    });
    await consumeOrderReservations(tx, txn.orderId);
  });

  return { ok: true, orderId: txn.orderId };
}
