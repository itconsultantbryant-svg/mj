import { jsonError, jsonSuccess } from "@/lib/api-response";
import { getUsdLrdRate } from "@/lib/exchange-rate";

export const dynamic = "force-dynamic";

/**
 * Daily job: fetch today's USD→LRD market rate and store it.
 * Schedule in vercel.json (00:05 UTC). Also self-heals on read via
 * GET /api/exchange-rate.
 */
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError("Cron not configured", [], 503);

  const auth = request.headers.get("authorization");
  const querySecret = request.nextUrl.searchParams.get("secret");
  if (auth !== `Bearer ${secret}` && querySecret !== secret) {
    return jsonError("Unauthorized", [], 401);
  }

  const data = await getUsdLrdRate({ allowStale: true });
  return jsonSuccess({ refreshed: true, ...data });
}
