import { z } from "zod";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import {
  WALLET_TOPUP_METHODS,
  WalletError,
  startWalletTopup,
} from "@/lib/wallet";

export const dynamic = "force-dynamic";

const schema = z.object({
  amount: z.coerce.number().positive().max(5000),
  method: z.enum(WALLET_TOPUP_METHODS),
  phone: z.string().max(50).optional().nullable(),
});

/** Add money to the signed-in customer's wallet via Winlib. */
export async function POST(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const result = await startWalletTopup({
      customerId: gate.session.user.id,
      amount: parsed.data.amount,
      method: parsed.data.method,
      phone: parsed.data.phone,
    });
    return jsonSuccess(result);
  } catch (error) {
    if (error instanceof WalletError) {
      return jsonError(error.message, [], error.status);
    }
    console.error("[wallet/topup]", error);
    return jsonError("Could not start the wallet top-up", [], 500);
  }
}
