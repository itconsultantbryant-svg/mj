import { jsonError, jsonSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getWinlibCollection, isWinlibConfigured, normalizeWinlibCollection } from "@/lib/winlib";
import { confirmWinlibOrder, failWinlibOrder, findWinlibTransaction } from "@/lib/winlib-payments";

export const dynamic = "force-dynamic";

/**
 * Poll the status of a Winlib collection and confirm the order when the
 * provider reports success. Used by checkout and order-success screens.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference")?.trim() || null;
  const orderCode = url.searchParams.get("order")?.trim() || null;

  if (!reference && !orderCode) {
    return jsonError("Missing reference or order", [], 422);
  }

  if (!isWinlibConfigured()) {
    return jsonSuccess({
      status: "unavailable",
      paymentStatus: "pending",
      reason: "not_configured",
    });
  }

  const found = await findWinlibTransaction({ reference, orderCode });
  if (!found?.transaction || !found.order) {
    return jsonError("Payment not found", [], 404);
  }

  const { transaction, meta, order } = found;
  const provider = meta.winlibProvider;
  if (!provider) {
    return jsonError("Payment provider missing", [], 409);
  }

  let collection;
  try {
    collection = normalizeWinlibCollection(
      await getWinlibCollection(provider, transaction.reference),
    );
  } catch (error) {
    console.error("[winlib-status] provider check failed", error);
    return jsonError("Could not check payment status", [], 502);
  }

  let paymentStatus = order.paymentStatus;

  if (collection.status === "succeeded" && paymentStatus !== "paid") {
    const confirmed = await confirmWinlibOrder({
      orderId: order.id,
      reference: transaction.reference,
      provider,
      amountCents: collection.amount,
      currency: collection.currency,
      source: "winlib-status",
    });
    if (!confirmed.ok) {
      return jsonError("Payment confirmation failed", [confirmed.error], 409);
    }
    paymentStatus = "paid";
  } else if (
    collection.status === "failed" &&
    paymentStatus !== "paid" &&
    paymentStatus !== "failed"
  ) {
    await failWinlibOrder({
      orderId: order.id,
      reference: transaction.reference,
      reason: collection.failureCode || "Provider declined the payment",
      eventId: "winlib-status",
    });
    paymentStatus = "failed";
  }

  const fresh = await prisma.order.findUnique({
    where: { id: order.id },
    select: { paymentStatus: true, orderStatus: true },
  });

  return jsonSuccess({
    status: collection.status || "unknown",
    paymentStatus: fresh?.paymentStatus ?? paymentStatus,
    orderStatus: fresh?.orderStatus ?? null,
    orderCode: order.code,
    orderId: order.id,
    reference: transaction.reference,
    clientSecret: provider === "stripe" ? collection.clientSecret : null,
    publishableKey: provider === "stripe" ? collection.publishableKey : null,
  });
}
