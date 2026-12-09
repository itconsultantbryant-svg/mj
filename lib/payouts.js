import { prisma } from "@/lib/prisma";
import {
  WinlibError,
  createWinlibWithdrawal,
  isWinlibConfigured,
  normalizeWinlibPhone,
  normalizeWinlibWithdrawal,
} from "@/lib/winlib";
import { roundMoney } from "@/lib/order-settlement";

/**
 * Seller and delivery-company withdrawals.
 *
 * Sellers pay a 10% withdrawal fee which is retained by the platform. Delivery
 * companies withdraw the full amount. Funds leave the wallet atomically when
 * the request is created; if the provider rejects the request it is refunded
 * exactly once.
 */

export const SELLER_WITHDRAWAL_FEE_RATE = 0.1;

export class PayoutError extends Error {
  /** @param {string} message @param {number} [status] */
  constructor(message, status = 422) {
    super(message);
    this.name = "PayoutError";
    this.status = status;
  }
}

export function providerForWithdrawalMethod(method) {
  if (method === "orange_money") return "orange";
  if (method === "mtn_mobile_money") return "mtn";
  return null;
}

export function payoutMethodLabel(provider) {
  return provider === "orange" ? "Orange Money" : "MTN Mobile Money";
}

async function refundPayout(payout, reason) {
  await prisma.$transaction(async (tx) => {
    const ref = `payout-refund:${payout.id}`;
    const existing = await tx.walletTransaction.findFirst({
      where: { reference: ref },
      select: { id: true },
    });
    if (existing) return;

    let balance = 0;
    if (payout.sellerId) {
      const seller = await tx.seller.update({
        where: { id: payout.sellerId },
        data: { walletBalance: { increment: payout.amount } },
        select: { walletBalance: true },
      });
      balance = seller.walletBalance;
    } else if (payout.deliveryCompanyId) {
      const company = await tx.deliveryCompany.update({
        where: { id: payout.deliveryCompanyId },
        data: { walletBalance: { increment: payout.amount } },
        select: { walletBalance: true },
      });
      balance = company.walletBalance;
    }

    await tx.walletTransaction.create({
      data: {
        sellerId: payout.sellerId || null,
        deliveryCompanyId: payout.deliveryCompanyId || null,
        type: "withdrawal_refund",
        amount: payout.amount,
        balance,
        description: `Refund for failed withdrawal ${payout.id}`,
        reference: ref,
      },
    });
    await tx.payout.update({
      where: { id: payout.id },
      data: { status: "failed", failureReason: String(reason || "").slice(0, 500) },
    });
    await tx.financialRecord.updateMany({
      where: { reference: `payout-fee:${payout.id}` },
      data: { status: "reversed" },
    });
  });
}

/**
 * @param {{
 *   role: "seller"|"delivery";
 *   accountId: string;
 *   amount: number;
 *   method?: string;
 *   phone: string;
 *   notes?: string | null;
 * }} input
 */
export async function requestWithdrawal(input) {
  const value = roundMoney(input.amount);
  if (!(value > 0)) throw new PayoutError("Enter a withdrawal amount");

  const provider = providerForWithdrawalMethod(input.method || "mtn_mobile_money");
  if (!provider) throw new PayoutError("Choose MTN Mobile Money or Orange Money");

  const destination = normalizeWinlibPhone(input.phone);
  if (!destination) throw new PayoutError("Enter a valid Liberian mobile money number");

  if (!isWinlibConfigured()) {
    throw new PayoutError("Withdrawals are not configured on this store", 503);
  }

  const isSeller = input.role === "seller";
  const fee = isSeller ? roundMoney(value * SELLER_WITHDRAWAL_FEE_RATE) : 0;
  const net = roundMoney(value - fee);

  const minSetting = await prisma.setting.findUnique({ where: { key: "min_payout_amount" } });
  const min = Math.max(0.01, Number(minSetting?.value || 1));
  if (value < min) {
    throw new PayoutError(`Minimum withdrawal is $${min.toFixed(2)}`);
  }

  const payout = await prisma.$transaction(async (tx) => {
    let balanceAfter = 0;
    if (isSeller) {
      const seller = await tx.seller.findUnique({
        where: { id: input.accountId },
        select: { walletBalance: true },
      });
      if (!seller) throw new PayoutError("Seller account not found", 404);
      if (roundMoney(seller.walletBalance) < value) {
        throw new PayoutError("Your wallet balance is lower than this withdrawal");
      }
      const updated = await tx.seller.update({
        where: { id: input.accountId },
        data: { walletBalance: { decrement: value } },
        select: { walletBalance: true },
      });
      balanceAfter = updated.walletBalance;
    } else {
      const company = await tx.deliveryCompany.findUnique({
        where: { id: input.accountId },
        select: { walletBalance: true },
      });
      if (!company) throw new PayoutError("Delivery company not found", 404);
      if (roundMoney(company.walletBalance) < value) {
        throw new PayoutError("Your wallet balance is lower than this withdrawal");
      }
      const updated = await tx.deliveryCompany.update({
        where: { id: input.accountId },
        data: { walletBalance: { decrement: value } },
        select: { walletBalance: true },
      });
      balanceAfter = updated.walletBalance;
    }

    const created = await tx.payout.create({
      data: {
        sellerId: isSeller ? input.accountId : null,
        deliveryCompanyId: isSeller ? null : input.accountId,
        amount: value,
        feeAmount: fee,
        netAmount: net,
        method: input.method || "mtn_mobile_money",
        provider,
        phone: destination,
        status: "processing",
        notes: input.notes?.trim() ? input.notes.trim().slice(0, 1000) : null,
      },
    });

    await tx.walletTransaction.create({
      data: {
        sellerId: isSeller ? input.accountId : null,
        deliveryCompanyId: isSeller ? null : input.accountId,
        type: "withdrawal",
        amount: -value,
        balance: balanceAfter,
        description: `Withdrawal to ${payoutMethodLabel(provider)}${fee > 0 ? ` (10% fee $${fee.toFixed(2)})` : ""}`,
        reference: `payout:${created.id}`,
      },
    });
    return created;
  });

  if (fee > 0) {
    try {
      await prisma.financialRecord.create({
        data: {
          type: "platform_fee",
          currency: "USD",
          amountCents: Math.round(fee * 100),
          status: "settled",
          reference: `payout-fee:${payout.id}`,
          provider: "market-junction",
          note: `10% withdrawal fee retained from payout ${payout.id}`,
          metadata: JSON.stringify({
            payoutId: payout.id,
            sellerId: payout.sellerId,
            gross: value,
            fee,
          }),
        },
      });
    } catch (error) {
      console.error("[payout] platform fee record failed", error);
    }
  }

  try {
    const response = await createWinlibWithdrawal({
      provider,
      amount: net,
      phone: destination,
      externalId: `payout-${payout.id}`,
      idempotencyKey: `payout:${payout.id}`,
    });
    const normalized = normalizeWinlibWithdrawal(response);
    const providerFailed = normalized.status ? /fail|reject|cancel/i.test(normalized.status) : false;

    if (providerFailed) {
      await refundPayout(payout, "Provider rejected the withdrawal");
      throw new PayoutError("The provider could not complete this withdrawal. Your wallet was refunded.");
    }

    await prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: "completed",
        reference: normalized.reference || normalized.id || `payout-${payout.id}`,
        failureReason: null,
      },
    });
    return prisma.payout.findUnique({ where: { id: payout.id } });
  } catch (error) {
    if (error instanceof PayoutError) throw error;

    const status = error instanceof WinlibError ? error.status : 0;
    const message = error instanceof Error ? error.message : "Withdrawal failed";

    if (status >= 400 && status < 500) {
      await refundPayout(payout, message);
      throw new PayoutError(`Withdrawal could not be completed: ${message}`);
    }

    // Ambiguous provider/timeout failure: keep the payout in review instead of
    // refunding, so a payout that actually went through cannot be duplicated.
    await prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: "processing",
        failureReason: message.slice(0, 500),
        notes: [payout.notes, "Provider confirmation pending — check before retrying."]
          .filter(Boolean)
          .join("\n")
          .slice(0, 1000),
      },
    });
    return prisma.payout.findUnique({ where: { id: payout.id } });
  }
}
