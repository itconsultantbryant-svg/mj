import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { buildPaymentReceipt } from "@/lib/payment-receipt";

export const dynamic = "force-dynamic";

/** Latest payment receipt for the signed-in customer's own order. */
export async function GET(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const code = new URL(request.url).searchParams.get("code")?.trim();
  if (!code) return jsonError("Missing order code", [], 422);

  const order = await prisma.order.findFirst({
    where: { code, customerId: gate.session.user.id },
    select: {
      id: true,
      code: true,
      total: true,
      paymentMethod: true,
      paymentStatus: true,
      orderStatus: true,
      trackingId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!order) return jsonError("Receipt not found", [], 404);

  const transaction = await prisma.transaction.findFirst({
    where: { orderId: order.id, type: "payment" },
    orderBy: { createdAt: "desc" },
    select: {
      method: true,
      amount: true,
      currency: true,
      status: true,
      reference: true,
      meta: true,
      createdAt: true,
    },
  });

  return jsonSuccess(buildPaymentReceipt({ order, transaction }));
}
