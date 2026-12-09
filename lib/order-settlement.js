/**
 * Wallet settlement for paid orders.
 *
 * Once a customer's payment is confirmed:
 * - Product money (less marketplace commission) is credited to each seller's
 *   wallet.
 * - The delivery amount the customer paid is credited to the delivery company
 *   wallet. When the seller delivers with their own store delivery service, the
 *   delivery amount is credited to that seller's wallet instead.
 *
 * Every credit uses a stable reference and is written inside the same
 * transaction as the payment confirmation, so retried webhooks can never
 * double-credit a wallet.
 */

/** @param {number | string | null | undefined} value */
export function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * @param {import("@prisma/client").Prisma.TransactionClient} tx
 * @param {string} orderId
 * @returns {Promise<{ settled: boolean; sellerCredits: number; deliveryCredit: number }>}
 */
export async function settleOrderWallets(tx, orderId) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      shippingCost: true,
      deliveryFee: true,
      isPickup: true,
      deliveryCompanyId: true,
      storeDeliveryId: true,
      storeDelivery: { select: { sellerId: true } },
      items: {
        select: { id: true, sellerId: true, sellerEarning: true, paymentStatus: true },
      },
    },
  });

  if (!order) return { settled: false, sellerCredits: 0, deliveryCredit: 0 };

  let sellerCredits = 0;

  // Group product earnings per seller so one wallet credit covers all lines.
  /** @type {Map<string, number>} */
  const earningsBySeller = new Map();
  for (const line of order.items) {
    if (!line.sellerId || line.paymentStatus === "settled") continue;
    const amount = roundMoney(line.sellerEarning);
    if (amount <= 0) continue;
    earningsBySeller.set(
      line.sellerId,
      roundMoney((earningsBySeller.get(line.sellerId) || 0) + amount),
    );
  }

  for (const [sellerId, amount] of earningsBySeller) {
    const reference = `order:${order.id}:seller:${sellerId}`;
    const existing = await tx.walletTransaction.findFirst({
      where: { reference },
      select: { id: true },
    });
    if (existing) {
      await tx.orderItem.updateMany({
        where: { orderId: order.id, sellerId, paymentStatus: { not: "settled" } },
        data: { paymentStatus: "settled" },
      });
      continue;
    }

    const seller = await tx.seller.update({
      where: { id: sellerId },
      data: {
        walletBalance: { increment: amount },
        totalEarnings: { increment: amount },
      },
      select: { walletBalance: true },
    });
    await tx.walletTransaction.create({
      data: {
        sellerId,
        orderId: order.id,
        type: "sale_credit",
        amount,
        balance: seller.walletBalance,
        description: `Sales earnings for order ${order.code}`,
        reference,
      },
    });
    await tx.orderItem.updateMany({
      where: { orderId: order.id, sellerId, paymentStatus: { not: "settled" } },
      data: { paymentStatus: "settled" },
    });
    sellerCredits = roundMoney(sellerCredits + amount);
  }

  // Delivery money. The customer-facing delivery charge is order.shippingCost;
  // fall back to deliveryFee for older orders that only stored the carrier fee.
  const deliveryAmount = roundMoney(
    !order.isPickup
      ? Math.max(Number(order.shippingCost) || 0, Number(order.deliveryFee) || 0)
      : 0,
  );

  let deliveryCredit = 0;

  if (deliveryAmount > 0 && order.deliveryCompanyId) {
    const reference = `order:${order.id}:delivery:${order.deliveryCompanyId}`;
    const existing = await tx.walletTransaction.findFirst({
      where: { reference },
      select: { id: true },
    });
    if (!existing) {
      const company = await tx.deliveryCompany.update({
        where: { id: order.deliveryCompanyId },
        data: { walletBalance: { increment: deliveryAmount } },
        select: { walletBalance: true },
      });
      await tx.walletTransaction.create({
        data: {
          deliveryCompanyId: order.deliveryCompanyId,
          orderId: order.id,
          type: "delivery_credit",
          amount: deliveryAmount,
          balance: company.walletBalance,
          description: `Delivery fee for order ${order.code}`,
          reference,
        },
      });
      deliveryCredit = deliveryAmount;
    }
  } else if (deliveryAmount > 0 && order.storeDeliveryId && order.storeDelivery?.sellerId) {
    const sellerId = order.storeDelivery.sellerId;
    const reference = `order:${order.id}:store-delivery:${sellerId}`;
    const existing = await tx.walletTransaction.findFirst({
      where: { reference },
      select: { id: true },
    });
    if (!existing) {
      const seller = await tx.seller.update({
        where: { id: sellerId },
        data: { walletBalance: { increment: deliveryAmount } },
        select: { walletBalance: true },
      });
      await tx.walletTransaction.create({
        data: {
          sellerId,
          orderId: order.id,
          type: "delivery_credit",
          amount: deliveryAmount,
          balance: seller.walletBalance,
          description: `Store delivery fee for order ${order.code}`,
          reference,
        },
      });
      deliveryCredit = deliveryAmount;
    }
  }

  return { settled: true, sellerCredits, deliveryCredit };
}
