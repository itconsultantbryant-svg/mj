import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { WalletError, payOrderWithWallet } from "@/lib/wallet";
import {
  ORDER_ONLINE_METHODS,
  startWinlibOrderPayment,
} from "@/lib/order-payments";

export const dynamic = "force-dynamic";

const schema = z.object({
  method: z.enum(["wallet", ...ORDER_ONLINE_METHODS]),
  phone: z.string().max(50).optional().nullable(),
});

/** Pay an existing unpaid customer order with wallet, mobile money, or card. */
export async function POST(request, context) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const { id } = context.params;

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    if (parsed.data.method === "wallet") {
      const result = await payOrderWithWallet({
        orderId: id,
        customerId: gate.session.user.id,
      });
      return jsonSuccess({
        paid: true,
        status: "succeeded",
        paymentStatus: "paid",
        balance: result.balance,
        reference: `WALLET-${result.code}`,
        provider: "wallet",
        instructions: "Wallet payment received.",
      });
    }

    const order = await prisma.order.findFirst({
      where: { id, customerId: gate.session.user.id },
      select: {
        id: true,
        code: true,
        total: true,
        paymentStatus: true,
        orderStatus: true,
        shippingAddress: true,
      },
    });
    if (!order) return jsonError("Order not found", [], 404);

    let addressPhone = null;
    try {
      addressPhone = JSON.parse(order.shippingAddress || "{}")?.phone || null;
    } catch {
      addressPhone = null;
    }

    const result = await startWinlibOrderPayment({
      order,
      method: parsed.data.method,
      phone: parsed.data.phone || addressPhone,
      customerId: gate.session.user.id,
    });
    return jsonSuccess(result);
  } catch (error) {
    if (error instanceof WalletError) {
      return jsonError(error.message, [], error.status);
    }
    console.error("[customer/orders/pay]", error);
    return jsonError("Could not start the payment", [], 500);
  }
}
