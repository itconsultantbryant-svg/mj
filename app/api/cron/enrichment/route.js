import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { refreshEnrichmentProfile } from "@/lib/enrichment";

export const dynamic = "force-dynamic";

/**
 * Daily job: refresh enrichment profiles for opted-in customers whose
 * stored profile is older than 7 days. Scheduled in vercel.json.
 */
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError("Cron not configured", [], 503);

  const auth = request.headers.get("authorization");
  const querySecret = request.nextUrl.searchParams.get("secret");
  if (auth !== `Bearer ${secret}` && querySecret !== secret) {
    return jsonError("Unauthorized", [], 401);
  }

  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const stale = await prisma.customer.findMany({
    where: {
      enrichmentOptIn: true,
      socialHandle: { not: null },
      OR: [{ enrichmentUpdatedAt: null }, { enrichmentUpdatedAt: { lt: cutoff } }],
    },
    select: { id: true },
    take: 25,
  });

  let refreshed = 0;
  for (const row of stale) {
    const profile = await refreshEnrichmentProfile(row.id).catch(() => null);
    if (profile) refreshed += 1;
  }

  return jsonSuccess({ checked: stale.length, refreshed });
}
