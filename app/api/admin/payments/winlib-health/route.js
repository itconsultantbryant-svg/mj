import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import {
  WinlibError,
  getWinlibBalances,
  getWinlibEnvironment,
  isWinlibConfigured,
} from "@/lib/winlib";

export const dynamic = "force-dynamic";

/**
 * Admin-only Winlib diagnostics. Verifies the server-side merchant key
 * against Winlib and reports balances. Never returns the API key or the
 * webhook secret — only whether they are configured and which kind of key
 * (live/test) is in use.
 */
export async function GET() {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const apiKey = process.env.WINLIB_API_KEY?.trim() || "";
  const keyKind = apiKey.startsWith("wk_live_")
    ? "live"
    : apiKey.startsWith("wk_test_")
      ? "test"
      : apiKey
        ? "unknown"
        : "missing";

  const base = {
    configured: isWinlibConfigured(),
    keyKind,
    environment: getWinlibEnvironment(),
    webhookSecretSet: Boolean(process.env.WINLIB_WEBHOOK_SECRET?.trim()),
    webhookUrl: "https://marketjunctionlib.store/api/payments/winlib/webhook",
  };

  if (!base.configured) {
    return jsonSuccess({ ...base, reachable: false, reason: "not_configured" });
  }

  try {
    const balances = await getWinlibBalances();
    return jsonSuccess({ ...base, reachable: true, balances });
  } catch (error) {
    const status = error instanceof WinlibError ? error.status : 0;
    const message = error instanceof Error ? error.message : "Winlib unreachable";
    console.error("[winlib-health] balances check failed", status, message);
    return jsonSuccess({
      ...base,
      reachable: false,
      upstreamStatus: status || null,
      reason: message,
    });
  }
}
