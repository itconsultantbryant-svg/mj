import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { syncWalletTopup } from "@/lib/wallet";

export const dynamic = "force-dynamic";

/** Poll and reconcile a wallet top-up for the signed-in customer. */
export async function GET(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const reference = url.searchParams.get("reference")?.trim();
  if (!reference) return jsonError("Missing reference", [], 422);

  try {
    const result = await syncWalletTopup({
      reference,
      customerId: gate.session.user.id,
    });
    if (!result) return jsonError("Top-up not found", [], 404);
    return jsonSuccess(result);
  } catch (error) {
    console.error("[wallet/topup/status]", error);
    return jsonError("Could not check the top-up status", [], 502);
  }
}
