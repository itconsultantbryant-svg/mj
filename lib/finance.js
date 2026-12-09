/**
 * Financial ledger helpers.
 *
 * Market Junction records invoices, receivables/receipts, refunds, and
 * delivery-fee-on-arrival estimates as integer cents. These records are for
 * reconciliation and audit only — they never authorize a payment or refund.
 */

import { settleOrderWallets } from "@/lib/order-settlement";

/** @param {number | string | null | undefined} value */
export function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{
 *   orderId: string;
 *   code: string;
 *   total: number | string;
 *   paymentMethod: string;
 *   deliveryFeeOnArrival?: boolean;
 *   deliveryFeeEstimate?: number | string | null;
 * }} input
 */
export async function recordOrderFinancials(tx, input) {
  const amountCents = toCents(input.total);
  const records = [
    {
      orderId: input.orderId,
      type: "invoice",
      currency: "USD",
      amountCents,
      status: "issued",
      reference: input.code,
      provider: "market-junction",
      note: "Itemized invoice issued with the order.",
      metadata: JSON.stringify({ paymentMethod: input.paymentMethod }),
    },
    {
      orderId: input.orderId,
      type: "receivable",
      currency: "USD",
      amountCents,
      status: "pending",
      reference: input.code,
      provider: input.paymentMethod,
      note: "Amount to be settled by the selected payment provider or on delivery.",
      metadata: JSON.stringify({ paymentMethod: input.paymentMethod }),
    },
  ];

  if (input.deliveryFeeOnArrival) {
    records.push({
      orderId: input.orderId,
      type: "delivery_fee_on_arrival",
      currency: "USD",
      amountCents: toCents(input.deliveryFeeEstimate || 5.99),
      status: "pending_reconciliation",
      reference: input.code,
      provider: null,
      note: "Estimated carrier fee collected on arrival. Reconcile against the actual amount.",
      metadata: JSON.stringify({ estimated: true }),
    });
  }

  await tx.financialRecord.createMany({ data: records });
}

/**
 * Mark the receivable settled and create a receipt once a provider confirms
 * payment. Safe to call more than once from a webhook retry.
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{
 *   orderId: string;
 *   code: string;
 *   total: number | string;
 *   paymentMethod: string;
 *   reference?: string | null;
 * }} input
 */
export async function recordSettledPayment(tx, input) {
  await tx.financialRecord.updateMany({
    where: { orderId: input.orderId, type: "receivable" },
    data: { status: "settled" },
  });

  const existing = await tx.financialRecord.findFirst({
    where: { orderId: input.orderId, type: "receipt", reference: input.reference || input.code },
    select: { id: true },
  });

  if (!existing) {
    await tx.financialRecord.create({
      data: {
        orderId: input.orderId,
        type: "receipt",
        currency: "USD",
        amountCents: toCents(input.total),
        status: "settled",
        reference: input.reference || input.code,
        provider: input.paymentMethod,
        note: "Payment confirmed by the provider.",
        metadata: JSON.stringify({ paymentMethod: input.paymentMethod }),
      },
    });
  }

  // Credit seller and delivery wallets as soon as money is confirmed. This is
  // idempotent, so webhook retries and admin re-confirmation stay safe.
  await settleOrderWallets(tx, input.orderId);
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{ refundId: string; orderId: string; code: string; amount: number | string; method?: string | null }} input
 */
export async function recordCompletedRefund(tx, input) {
  const existing = await tx.financialRecord.findFirst({
    where: { type: "refund", reference: `refund-${input.refundId}` },
    select: { id: true },
  });
  if (existing) return;

  await tx.financialRecord.create({
    data: {
      orderId: input.orderId,
      type: "refund",
      currency: "USD",
      amountCents: toCents(input.amount),
      status: "completed",
      reference: `refund-${input.refundId}`,
      provider: input.method || null,
      note: `Refund completed for order ${input.code}.`,
      metadata: JSON.stringify({ refundId: input.refundId }),
    },
  });
}
