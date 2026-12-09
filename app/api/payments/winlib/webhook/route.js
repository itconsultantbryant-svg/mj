import { jsonError, jsonSuccess } from "@/lib/api-response";
import { getWinlibEnvironment, verifyWinlibSignature } from "@/lib/winlib";
import {
  confirmWinlibOrder,
  failWinlibOrder,
  findWinlibTransaction,
  winlibProviderForMethod,
} from "@/lib/winlib-payments";
import {
  confirmWalletTopup,
  failWalletTopup,
  findWalletTopupTransaction,
} from "@/lib/wallet";
import { settlePayoutFromWebhook } from "@/lib/payouts";

export const dynamic = "force-dynamic";

const MAX_SKEW_SECONDS = 300;

/**
 * Winlib collection webhook.
 *
 * Headers: X-Winlib-Timestamp, X-Winlib-Signature, X-Winlib-Delivery.
 * The signature is hex HMAC-SHA256 of `timestamp + "." + rawBody`.
 * Order transitions are idempotent, so a repeated delivery is harmless.
 */
export async function POST(request) {
  const secret = process.env.WINLIB_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[winlib-webhook] Missing WINLIB_WEBHOOK_SECRET");
    return jsonError("Webhook not configured", [], 503);
  }

  const raw = await request.text();
  const timestamp = request.headers.get("x-winlib-timestamp") || "";
  const signature = request.headers.get("x-winlib-signature") || "";
  const delivery = request.headers.get("x-winlib-delivery") || "";

  if (!delivery || !/^\d+$/.test(timestamp)) {
    return jsonError("Invalid webhook headers", [], 400);
  }
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > MAX_SKEW_SECONDS) {
    return jsonError("Stale webhook", [], 400);
  }
  if (!verifyWinlibSignature({ rawBody: raw, timestamp, signature, secret })) {
    return jsonError("Invalid signature", [], 400);
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return jsonError("Invalid JSON body", [], 400);
  }

  const eventType = String(
    payload?.type || payload?.event || payload?.event_type || "",
  );
  const data =
    payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data)
      ? payload.data
      : payload;

  const environment = getWinlibEnvironment();
  const environmentMatches =
    !data?.environment || String(data.environment) === environment;

  // Seller/delivery withdrawals settle here: payout.succeeded completes the
  // payout, payout.failed refunds the wallet exactly once.
  if (eventType.startsWith("payout.")) {
    if (!environmentMatches) {
      return jsonSuccess({ received: true, ignored: true, reason: "environment_mismatch" });
    }
    try {
      const settled = await settlePayoutFromWebhook({
        reference: data?.id || payload?.id || null,
        externalId: data?.external_id || payload?.external_id || null,
        succeeded: eventType === "payout.succeeded",
        reason: data?.failure_code || data?.failure_reason || null,
      });
      if (!settled.ok) {
        console.warn("[winlib-webhook] payout not found", {
          eventType,
          id: data?.id || null,
          externalId: data?.external_id || null,
        });
      }
      return jsonSuccess({ received: true });
    } catch (error) {
      console.error("[winlib-webhook] payout handler error", error);
      return jsonError("Processing failed", [], 500);
    }
  }

  if (!eventType.startsWith("collection.")) {
    return jsonSuccess({ received: true, ignored: true });
  }

  if (!environmentMatches) {
    return jsonSuccess({ received: true, ignored: true, reason: "environment_mismatch" });
  }

  const reference = data?.id || payload?.payment_id || payload?.id || null;
  const externalId = data?.external_id || payload?.external_id || null;

  if (!reference && !externalId) {
    return jsonError("Missing payment reference", [], 422);
  }

  // Wallet top-ups are not attached to an order; reconcile them first.
  const walletTopup = await findWalletTopupTransaction({
    reference: reference ? String(reference) : null,
    externalId: externalId ? String(externalId) : null,
  });
  if (walletTopup) {
    try {
      if (eventType === "collection.succeeded") {
        const confirmed = await confirmWalletTopup({
          reference: walletTopup.reference,
          amountCents: data?.amount ?? null,
          currency: data?.currency ?? null,
          source: "winlib-webhook",
          eventId: delivery,
        });
        if (!confirmed.ok) {
          console.error("[winlib-webhook] wallet top-up confirmation failed", confirmed.error);
          if (confirmed.error === "amount_mismatch" || confirmed.error === "currency_mismatch") {
            return jsonSuccess({ received: true, ignored: true, reason: confirmed.error });
          }
          return jsonError("Wallet confirmation failed", [], 500);
        }
      } else if (eventType === "collection.failed") {
        await failWalletTopup({ reference: walletTopup.reference });
      }
    } catch (error) {
      console.error("[winlib-webhook] wallet top-up handler error", error);
      return jsonError("Processing failed", [], 500);
    }
    return jsonSuccess({ received: true });
  }

  const found = await findWinlibTransaction({
    reference: reference ? String(reference) : null,
    externalId: externalId ? String(externalId) : null,
  });

  // Unknown payment: acknowledge so Winlib stops retrying. Log for review.
  if (!found?.transaction || !found.order) {
    console.warn("[winlib-webhook] payment not found", { reference, externalId, eventType });
    return jsonSuccess({ received: true, ignored: true });
  }

  const { transaction, meta, order } = found;
  const provider =
    meta.winlibProvider || winlibProviderForMethod(transaction.method) || "mtn";

  try {
    if (eventType === "collection.succeeded") {
      const confirmed = await confirmWinlibOrder({
        orderId: order.id,
        reference: transaction.reference,
        provider,
        amountCents: data?.amount ?? null,
        currency: data?.currency ?? null,
        source: "winlib-webhook",
        eventId: delivery,
      });
      if (!confirmed.ok) {
        console.error("[winlib-webhook] confirmation failed", confirmed.error);
        // A mismatch is not retryable; acknowledge to avoid a delivery loop.
        if (confirmed.error === "amount_mismatch" || confirmed.error === "currency_mismatch") {
          return jsonSuccess({ received: true, ignored: true, reason: confirmed.error });
        }
        return jsonError("Confirmation failed", [], 500);
      }
    } else if (eventType === "collection.failed") {
      await failWinlibOrder({
        orderId: order.id,
        reference: transaction.reference,
        reason: data?.failure_code || data?.failure_reason || "Provider declined the payment",
        eventId: delivery,
      });
    }
  } catch (error) {
    console.error("[winlib-webhook] handler error", error);
    return jsonError("Processing failed", [], 500);
  }

  return jsonSuccess({ received: true });
}
