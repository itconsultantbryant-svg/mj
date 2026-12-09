import { prisma } from "@/lib/prisma";
import { settleOrderWallets } from "@/lib/order-settlement";

/**
 * Wallet settlement is idempotent, so it can be called both when payment is
 * confirmed and again when the customer confirms delivery.
 * @param {string} orderId
 */
export async function settleSellerEarningsForOrder(orderId) {
  await prisma.$transaction((tx) => settleOrderWallets(tx, orderId));
}
