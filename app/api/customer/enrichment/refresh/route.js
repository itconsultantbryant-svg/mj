import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { refreshEnrichmentProfile } from "@/lib/enrichment";

export const dynamic = "force-dynamic";

/**
 * Refresh the consented public-web enrichment profile now.
 * Only runs when the customer opted in and declared a public handle.
 */
export async function POST() {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const customer = await prisma.customer.findUnique({
    where: { id: gate.session.user.id },
    select: { enrichmentOptIn: true, socialHandle: true },
  });
  if (!customer) return jsonError("Account not found", [], 404);
  if (!customer.enrichmentOptIn) {
    return jsonError("Opt in to personalized web insights first", [], 403);
  }
  if (!customer.socialHandle) {
    return jsonError("Add a public social handle first", [], 422);
  }

  const profile = await refreshEnrichmentProfile(gate.session.user.id);
  if (!profile) return jsonError("Could not refresh profile right now", [], 502);

  return jsonSuccess({ profile, updatedAt: new Date().toISOString() });
}
