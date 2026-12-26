import { prisma } from "@/lib/prisma";
import { recordSettledPayment } from "@/lib/finance";
import {
  createWinlibCollection,
  getWinlibCollection,
  isWinlibConfigured,
  normalizeWinlibCollection,
  normalizeWinlibPhone,
  waitForWinlibCollection,
} from "@/lib/winlib";
import { ensureOrderStockReserved } from "@/lib/stock-reservations";

/**
 * Customer wallet helpers.
 *
 * A wallet top-up is a Winlib collection (MTN MoMo, Orange Money, or card)
 * recorded as a `wallet_topup` transaction. It is credited exactly once, even
 * if the status poll and the signed webhook both report success.
 */

export const WALLET_TOPUP_METHODS = ["mtn_mobile_money", "orange_money", "winlib_card"];

export class WalletError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.name = "WalletError";
    this.status = status;
  }
}

export function winlibProviderForWalletMethod(method) {
  if (method === "orange_money") return "orange";
  if (method === "winlib_card") return "stripe";
  if (method === "mtn_mobile_money") return "mtn";
  return null;
}

export function walletMethodLabel(method) {
  if (method === "orange_money") return "Orange Money";
  if (method === "winlib_card") return "card";
  if (method === "mtn_mobile_money") return "MTN Mobile Money";
  return "wallet";
}

/** Normalize a top-up amount to whole cents. */
export function normalizeTopupAmount(raw) {
  const value = Math.round(Number(raw) * 100) / 100;
  if (!Number.isFinite(value) || value < 1) {
    throw new WalletError("The minimum wallet top-up is $1.00");
  }
  if (value > 5000) {
    throw new WalletError("The maximum wallet top-up is $5,000.00");
  }
  return value;
}

function parseMeta(transaction) {
  try {
    return transaction?.meta ? JSON.parse(transaction.meta) : {};
  } catch {
    return {};
  }
}

/**
 * Increment a customer's balance and write the matching wallet ledger row.
 * Call inside a Prisma transaction together with the business transition.
 *
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{ customerId: string; amount: number; description?: string|null; reference?: string|null; type?: string }} input
 */
function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export async function creditWallet(tx, input) {
  const amount = roundMoney(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new WalletError("Invalid wallet credit");

  const customer = await tx.customer.update({
    where: { id: input.customerId },
    data: { walletBalance: { increment: amount } },
    select: { walletBalance: true },
  });
  const balance = roundMoney(customer.walletBalance);

  const entry = await tx.walletTransaction.create({
    data: {
      customerId: input.customerId,
      type: input.type || "topup",
      amount,
      balance,
      description: input.description || "Wallet top-up",
      reference: input.reference || null,
    },
  });

  return { balance, entry };
}

/**
 * Debit a wallet atomically. The conditional update prevents two concurrent
 * orders from spending the same balance.
 *
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {{ customerId: string; amount: number; description?: string|null; reference?: string|null }} input
 */
export async function debitWallet(tx, input) {
  const amount = roundMoney(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new WalletError("Invalid wallet charge");

  const debited = await tx.customer.updateMany({
    where: { id: input.customerId, walletBalance: { gte: amount } },
    data: { walletBalance: { decrement: amount } },
  });
  if (debited.count !== 1) throw new WalletError("Insufficient wallet balance");

  const customer = await tx.customer.findUnique({
    where: { id: input.customerId },
    select: { walletBalance: true },
  });
  if (!customer) throw new WalletError("Wallet account not found", 404);
  const balance = roundMoney(customer.walletBalance);

  const entry = await tx.walletTransaction.create({
    data: {
      customerId: input.customerId,
      type: "payment",
      amount: -amount,
      balance,
      description: input.description || "Wallet payment",
      reference: input.reference || null,
    },
  });

  return { balance, entry };
}

/**
 * Pay an order from the customer's wallet, atomically.
 *
 * @param {{ orderId: string; customerId: string }} input
 */
export async function payOrderWithWallet({ orderId, customerId }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, customerId },
      select: {
        id: true,
        code: true,
        total: true,
        paymentStatus: true,
        orderStatus: true,
        paymentMethod: true,
      },
    });
    if (!order) throw new WalletError("Order not found", 404);
    if (order.paymentStatus === "paid" || order.paymentStatus === "refunded") {
      throw new WalletError("This order is already paid", 409);
    }
    if (order.orderStatus === "cancelled") {
      throw new WalletError("This order was cancelled", 409);
    }

    // Re-check stock for the order (revives an expired/released hold, or
    // confirms the active hold) and consume it as payment settles.
    try {
      await ensureOrderStockReserved(tx, order.id, { consume: true });
    } catch (error) {
      if (error instanceof Error && error.message === "INSUFFICIENT_STOCK") {
        throw new WalletError("Some items in this order are no longer in stock", 409);
      }
      throw error;
    }

    const reference = `WALLET-${order.code}-${Date.now().toString(36).toUpperCase()}`;
    const { balance } = await debitWallet(tx, {
      customerId,
      amount: order.total,
      description: `Payment for order ${order.code}`,
      reference,
    });

    await tx.transaction.create({
      data: {
        orderId: order.id,
        customerId,
        type: "payment",
        method: "wallet",
        amount: order.total,
        currency: "USD",
        status: "completed",
        reference,
        meta: JSON.stringify({ provider: "wallet" }),
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: "paid",
        orderStatus: "accepted",
        paymentMethod: "wallet",
        trackingId: reference,
      },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: "accepted",
        comment: "Wallet payment confirmed",
        createdBy: "wallet",
      },
    });
    await recordSettledPayment(tx, {
      orderId: order.id,
      code: order.code,
      total: order.total,
      paymentMethod: "wallet",
      reference,
    });

    return { orderId: order.id, code: order.code, total: order.total, balance };
  });
}

/**
 * Start a wallet top-up collection. Returns the provider status immediately;
 * `paid` is true when Winlib settles synchronously (common in test mode).
 *
 * @param {{ customerId: string; amount: number; method: string; phone?: string|null }} input
 */
export async function startWalletTopup({ customerId, amount, method, phone }) {
  if (!WALLET_TOPUP_METHODS.includes(method)) {
    throw new WalletError("Choose MTN Mobile Money, Orange Money, or card");
  }
  if (!isWinlibConfigured()) {
    throw new WalletError("Wallet top-ups are not configured on this store", 503);
  }

  const value = normalizeTopupAmount(amount);
  const provider = winlibProviderForWalletMethod(method);
  if (provider !== "stripe") {
    const normalized = normalizeWinlibPhone(phone);
    if (!normalized) {
      throw new WalletError("Enter a valid Liberian mobile money number");
    }
  }

  const externalId = `WT-${customerId.slice(-6)}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const created = normalizeWinlibCollection(
    await createWinlibCollection({
      provider,
      amount: value,
      currency: "USD",
      externalId,
      phone: provider === "stripe" ? null : phone,
    }),
  );
  if (!created.id) throw new WalletError("Wallet top-up could not be started", 502);

  const settled = await waitForWinlibCollection(provider, created.id, {
    attempts: provider === "stripe" ? 10 : 5,
    delayMs: provider === "stripe" ? 1000 : 800,
    wantClientSecret: provider === "stripe",
  });

  await prisma.transaction.create({
    data: {
      customerId,
      type: "wallet_topup",
      method,
      amount: value,
      currency: "USD",
      status: "pending",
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

  if (settled.status === "succeeded") {
    const confirmed = await confirmWalletTopup({
      reference: created.id,
      amountCents: Math.round(value * 100),
      currency: "USD",
      source: "winlib-create",
    });
    if (!confirmed.ok) {
      throw new WalletError("Payment received but the wallet could not be credited", 502);
    }
    return {
      paid: true,
      status: "succeeded",
      reference: created.id,
      provider: walletMethodLabel(method),
      balance: confirmed.balance,
      instructions: `$${value.toFixed(2)} was added to your wallet.`,
    };
  }

  if (settled.status === "failed") {
    await failWalletTopup({ reference: created.id });
    return {
      failed: true,
      status: "failed",
      reference: created.id,
      provider: walletMethodLabel(method),
      instructions: `${walletMethodLabel(method)} declined the payment. Try another method.`,
    };
  }

  return {
    pending: true,
    status: settled.status || "pending",
    reference: created.id,
    provider: walletMethodLabel(method),
    providerStatus: settled.status,
    clientSecret: provider === "stripe" ? settled.clientSecret : null,
    publishableKey: provider === "stripe" ? settled.publishableKey : null,
    instructions:
      provider === "stripe"
        ? `Confirm the $${value.toFixed(2)} card payment to add money to your wallet.`
        : `Approve the $${value.toFixed(2)} ${walletMethodLabel(method)} request on your phone. This page updates automatically.`,
  };
}

/**
 * Find a wallet top-up transaction by Winlib id, merchant external id, or both.
 *
 * @param {{ reference?: string|null; externalId?: string|null; customerId?: string|null }} [lookup]
 */
export async function findWalletTopupTransaction({ reference, externalId, customerId } = {}) {
  const scoped = customerId ? { customerId } : {};
  /** @type {any} */
  let transaction = null;

  if (reference) {
    transaction = await prisma.transaction.findFirst({
      where: { reference: String(reference), type: "wallet_topup", ...scoped },
      orderBy: { createdAt: "desc" },
    });
  }
  if (!transaction && externalId) {
    transaction = await prisma.transaction.findFirst({
      where: { type: "wallet_topup", meta: { contains: String(externalId) }, ...scoped },
      orderBy: { createdAt: "desc" },
    });
  }
  return transaction;
}

/**
 * Credit a wallet top-up exactly once after a verified provider confirmation.
 *
 * @param {{ reference: string; amountCents?: number|null; currency?: string|null; source?: string; eventId?: string|null }} input
 */
export async function confirmWalletTopup(input) {
  const transaction = await findWalletTopupTransaction({ reference: input.reference });
  if (!transaction) return { ok: false, error: "not_found" };
  if (!transaction.customerId) return { ok: false, error: "customer_missing" };
  if (transaction.status === "failed") return { ok: false, error: "payment_failed" };
  if (transaction.status === "completed") {
    const customer = await prisma.customer.findUnique({
      where: { id: transaction.customerId },
      select: { walletBalance: true },
    });
    return {
      ok: true,
      alreadyCredited: true,
      balance: customer?.walletBalance ?? null,
      customerId: transaction.customerId,
      amount: transaction.amount,
    };
  }

  if (
    input.amountCents != null &&
    Math.round(Number(transaction.amount) * 100) !== Number(input.amountCents)
  ) {
    return { ok: false, error: "amount_mismatch" };
  }
  if (input.currency && String(input.currency).toUpperCase() !== "USD") {
    return { ok: false, error: "currency_mismatch" };
  }

  let balance = null;
  await prisma.$transaction(async (tx) => {
    // Claim the pending row; a concurrent poll/webhook will lose this race and
    // read the balance without crediting a second time.
    const claimed = await tx.transaction.updateMany({
      where: { id: transaction.id, status: "pending" },
      data: { status: "completed" },
    });
    if (claimed.count === 0) {
      const customer = await tx.customer.findUnique({
        where: { id: transaction.customerId },
        select: { walletBalance: true },
      });
      balance = customer?.walletBalance ?? null;
      return;
    }

    const credited = await creditWallet(tx, {
      customerId: transaction.customerId,
      amount: transaction.amount,
      description: `Wallet top-up via ${walletMethodLabel(transaction.method)}`,
      reference: transaction.reference,
    });
    balance = credited.balance;
  });

  return {
    ok: true,
    balance,
    customerId: transaction.customerId,
    amount: transaction.amount,
  };
}

/** Mark a wallet top-up failed. Safe to call more than once. */
export async function failWalletTopup({ reference, externalId } = {}) {
  const transaction = await findWalletTopupTransaction({ reference, externalId });
  if (!transaction) return { ok: false, error: "not_found" };
  await prisma.transaction.updateMany({
    where: { id: transaction.id, status: "pending" },
    data: { status: "failed" },
  });
  return { ok: true, customerId: transaction.customerId };
}

/**
 * Poll Winlib for a wallet top-up and reconcile it. Used by the wallet screen.
 *
 * @param {{ reference: string; customerId: string }} input
 */
export async function syncWalletTopup({ reference, customerId }) {
  const transaction = await findWalletTopupTransaction({ reference, customerId });
  if (!transaction) return null;

  const meta = parseMeta(transaction);
  const provider = meta.winlibProvider;

  if (transaction.status === "pending" && provider) {
    try {
      const collection = normalizeWinlibCollection(
        await getWinlibCollection(provider, transaction.reference),
      );
      if (collection.status === "succeeded") {
        const confirmed = await confirmWalletTopup({
          reference: transaction.reference,
          amountCents: collection.amount,
          currency: collection.currency,
          source: "winlib-wallet-status",
        });
        if (!confirmed.ok) {
          console.error("[wallet] top-up confirmation failed", confirmed.error);
          if (confirmed.error === "amount_mismatch" || confirmed.error === "currency_mismatch") {
            await failWalletTopup({ reference: transaction.reference });
            transaction.status = "failed";
          }
        } else {
          transaction.status = "completed";
        }
      } else if (
        collection.status === "failed" ||
        /_PAYMENT_FAILED$/.test(String(collection.failureCode || ""))
      ) {
        await failWalletTopup({ reference: transaction.reference });
        transaction.status = "failed";
      }
      const customer = await prisma.customer.findUnique({
        where: { id: customerId },
        select: { walletBalance: true },
      });
      return {
        status: collection.status || "pending",
        paymentStatus:
          transaction.status === "completed"
            ? "paid"
            : transaction.status === "failed"
              ? "failed"
              : "pending",
        balance: customer?.walletBalance ?? null,
        reference: transaction.reference,
        provider: walletMethodLabel(transaction.method),
        clientSecret: provider === "stripe" ? collection.clientSecret : null,
        publishableKey: provider === "stripe" ? collection.publishableKey : null,
      };
    } catch (error) {
      console.error("[wallet] status check failed", error);
    }
  }

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { walletBalance: true },
  });
  return {
    status: transaction.status === "completed" ? "succeeded" : transaction.status,
    paymentStatus:
      transaction.status === "completed"
        ? "paid"
        : transaction.status === "failed"
          ? "failed"
          : "pending",
    balance: customer?.walletBalance ?? null,
    reference: transaction.reference,
    provider: walletMethodLabel(transaction.method),
    clientSecret: null,
    publishableKey: null,
  };
}
