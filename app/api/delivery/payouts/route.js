import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { PayoutError, requestWithdrawal } from "@/lib/payouts";

export const dynamic = "force-dynamic";

const schema = z.object({
  amount: z.coerce.number().positive(),
  method: z.enum(["mtn_mobile_money", "orange_money"]).default("mtn_mobile_money"),
  phone: z.string().trim().min(9).max(50),
  notes: z.string().max(1000).optional().nullable(),
});

export async function GET() {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;
  const payouts = await prisma.payout.findMany({
    where: { deliveryCompanyId: gate.session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return jsonSuccess(payouts);
}

export async function POST(request) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const payout = await requestWithdrawal({
      role: "delivery",
      accountId: gate.session.user.id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      phone: parsed.data.phone,
      notes: parsed.data.notes,
    });

    return jsonSuccess({
      payout,
      message:
        payout?.status === "completed"
          ? "Withdrawal sent to your mobile money account"
          : "Withdrawal submitted and is being confirmed by the provider",
    });
  } catch (error) {
    if (error instanceof PayoutError) return jsonError(error.message, [], error.status);
    console.error("[delivery-payout]", error);
    return jsonError("Could not process withdrawal", [], 500);
  }
}
