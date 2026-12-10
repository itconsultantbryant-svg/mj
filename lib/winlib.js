import crypto from "node:crypto";

/**
 * WinAggregator (Winlib) client.
 *
 * One merchant API for Liberian MTN MoMo, Orange Money, cards, and SMS.
 * Docs: https://winaggregator.com/#/docs (OpenAPI: /api/v1/openapi.json)
 *
 * Amounts are integer minor units: 1000 = 10.00. API keys determine the
 * merchant and the test/live workspace, so the key must never reach the
 * browser.
 */

const DEFAULT_BASE_URL = "https://winaggregator.com/api/v1";
const PROVIDERS = new Set(["mtn", "orange", "stripe"]);

export class WinlibError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {unknown} [body]
   */
  constructor(message, status = 500, body = null) {
    super(message);
    this.name = "WinlibError";
    this.status = status;
    this.body = body;
  }
}

export function getWinlibBaseUrl() {
  const configured = process.env.WINLIB_API_BASE_URL?.trim();
  return (configured || DEFAULT_BASE_URL).replace(/\/$/, "");
}

export function isWinlibConfigured() {
  return Boolean(process.env.WINLIB_API_KEY?.trim());
}

export function getWinlibEnvironment() {
  // The API key itself determines the workspace (wk_test_… / wk_live_…);
  // a dashboard selector or X-Environment header cannot change it. Derive
  // the label from the key so webhook environment checks always match.
  const key = process.env.WINLIB_API_KEY?.trim() || "";
  if (key.startsWith("wk_live_")) return "live";
  if (key.startsWith("wk_test_")) return "test";
  return process.env.WINLIB_ENVIRONMENT === "live" ? "live" : "test";
}

/**
 * Canonicalize a Liberian mobile money number to local format
 * (`0771234567`), which Winlib accepts for collections, payouts, and SMS.
 * Accepts local, bare 9-digit, 231, and +231 input.
 */
export function normalizeWinlibPhone(raw) {
  if (!raw?.trim()) return null;
  let p = raw.trim().replace(/[^\d+]/g, "");
  if (!p) return null;
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("231") && p.length === 12) p = `0${p.slice(3)}`;
  else if (p.length === 9) p = `0${p}`;
  return /^0\d{9}$/.test(p) ? p : null;
}

/**
 * @param {string} path
 * @param {{ method?: "GET"|"POST"|"PATCH"|"DELETE"; body?: unknown; idempotencyKey?: string; timeoutMs?: number }} [options]
 */
export async function winlibRequest(path, options = {}) {
  const apiKey = process.env.WINLIB_API_KEY?.trim();
  if (!apiKey) throw new WinlibError("Winlib is not configured", 503);

  const method = options.method || "GET";
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
    "User-Agent": "MarketJunction/1.0 (+https://marketjunctionlib.store)",
    "X-Environment": getWinlibEnvironment(),
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  const response = await fetch(`${getWinlibBaseUrl()}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs || 20000),
    cache: "no-store",
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      payload?.error?.message ||
      payload?.error ||
      payload?.message ||
      `Winlib request failed (${response.status})`;
    throw new WinlibError(String(message), response.status, payload);
  }
  return payload;
}

/**
 * Create an MTN, Orange, or Stripe collection.
 * @param {{ provider: "mtn"|"orange"|"stripe"; amount: number; currency?: "USD"|"LRD"; externalId: string; phone?: string|null; idempotencyKey?: string }} input
 */
export async function createWinlibCollection(input) {
  if (!PROVIDERS.has(input.provider)) {
    throw new WinlibError("Unsupported Winlib provider", 400);
  }
  const currency = input.currency === "LRD" ? "LRD" : "USD";
  const amount = Math.round(Number(input.amount) * 100);
  if (!Number.isFinite(amount) || amount < 1) {
    throw new WinlibError("Amount must be at least 0.01", 422);
  }

  const body = {
    provider: input.provider,
    amount,
    currency,
    external_id: String(input.externalId).slice(0, 200),
  };

  if (input.provider !== "stripe") {
    const phone = normalizeWinlibPhone(input.phone);
    if (!phone) throw new WinlibError("A valid Liberian mobile money number is required", 422);
    body.phone = phone;
  }

  return winlibRequest(`/${input.provider}/payments`, {
    method: "POST",
    body,
    // Stable per order attempt/provider so a retried request cannot double charge.
    idempotencyKey: input.idempotencyKey || `${input.externalId}:${input.provider}`,
  });
}

/**
 * @param {"mtn"|"orange"|"stripe"} provider
 * @param {string} paymentId
 */
export async function getWinlibCollection(provider, paymentId) {
  if (!PROVIDERS.has(provider)) throw new WinlibError("Unsupported Winlib provider", 400);
  return winlibRequest(`/${provider}/payments/${encodeURIComponent(paymentId)}`);
}

/** Collection statuses that will not change without a new attempt. */
export function isWinlibTerminalStatus(status) {
  return status === "succeeded" || status === "failed";
}

/**
 * Normalize a collection response. Winlib may wrap the payment in `data` or
 * `payment`; the fields themselves follow the docs (`id`, `status`,
 * `client_secret`, `publishable_key`).
 * @param {unknown} payload
 */
export function normalizeWinlibCollection(payload) {
  const p =
    payload && typeof payload === "object"
      ? /** @type {Record<string, any>} */ (payload).data ||
        /** @type {Record<string, any>} */ (payload).payment ||
        /** @type {Record<string, any>} */ (payload)
      : {};

  return {
    id: p.id ? String(p.id) : null,
    status: p.status ? String(p.status) : null,
    clientSecret: p.client_secret || p.clientSecret || null,
    publishableKey: p.publishable_key || p.publishableKey || null,
    amount: p.amount ?? null,
    currency: p.currency || null,
    failureCode: p.failure_code || p.failureCode || null,
    externalId: p.external_id || p.externalId || null,
    raw: payload,
  };
}

/**
 * Poll a collection until it reaches a terminal state. Card collections often
 * start as `submitting` and only return `client_secret` once Stripe is ready,
 * so pass `wantClientSecret` for cards.
 *
 * @param {"mtn"|"orange"|"stripe"} provider
 * @param {string} paymentId
 * @param {{ attempts?: number; delayMs?: number; wantClientSecret?: boolean }} [options]
 */
export async function waitForWinlibCollection(
  provider,
  paymentId,
  { attempts = 8, delayMs = 1000, wantClientSecret = false } = {},
) {
  let last = null;
  for (let i = 0; i < attempts; i += 1) {
    last = normalizeWinlibCollection(await getWinlibCollection(provider, paymentId));
    if (wantClientSecret && last.clientSecret) return last;
    if (isWinlibTerminalStatus(last.status)) return last;
    if (!wantClientSecret && last.status && last.status !== "queued" && last.status !== "submitting") {
      return last;
    }
    if (i < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return last;
}

/**
 * Send a customer SMS (max 160 characters).
 * @param {{ to: string; message: string; senderId?: string|null }} input
 */
export async function sendWinlibSms({ to, message, senderId }) {
  const destination = normalizeWinlibPhone(to);
  if (!destination) throw new WinlibError("Invalid phone number", 422);
  const text = String(message || "").trim().slice(0, 160);
  if (!text) throw new WinlibError("SMS message is empty", 422);

  const body = { destination, message: text };
  if (senderId && /^[A-Za-z0-9]{1,10}$/.test(senderId)) body.sender_id = senderId;

  const digest = crypto
    .createHash("sha256")
    .update(`${destination}|${text}`)
    .digest("hex")
    .slice(0, 40);

  return winlibRequest("/sms", {
    method: "POST",
    body,
    idempotencyKey: `sms-${digest}`,
  });
}

/**
 * Send an MTN MoMo or Orange Money payout from the merchant Winlib balance
 * to a recipient's mobile money account. Amount is major units here.
 *
 * Winlib exposes provider-specific disbursement endpoints
 * (`POST /{provider}/payouts`, merchant API key, Idempotency-Key header).
 * A 202 response means the payout was queued, not that it has landed —
 * settlement arrives via the `payout.succeeded` / `payout.failed` webhook.
 *
 * @param {{ provider: "mtn"|"orange"; amount: number; phone: string; currency?: "USD"|"LRD"; externalId: string; idempotencyKey?: string }} input
 */
export async function createWinlibWithdrawal(input) {
  const provider = input.provider === "orange" ? "orange" : "mtn";
  const phone = normalizeWinlibPhone(input.phone);
  if (!phone) throw new WinlibError("A valid Liberian mobile money number is required", 422);

  const amount = Math.round(Number(input.amount) * 100);
  if (!Number.isFinite(amount) || amount < 1) {
    throw new WinlibError("Withdrawal amount must be at least 0.01", 422);
  }

  const body = {
    provider,
    amount,
    currency: input.currency === "LRD" ? "LRD" : "USD",
    external_id: String(input.externalId).slice(0, 200),
    phone,
  };

  const override = process.env.WINLIB_PAYOUT_PATH?.trim() || process.env.WINLIB_WITHDRAW_PATH?.trim();
  const path = override || `/${provider}/payouts`;
  return winlibRequest(path, {
    method: "POST",
    body,
    idempotencyKey: input.idempotencyKey || `payout:${input.externalId}`,
    timeoutMs: 30000,
  });
}

/**
 * Merchant provider/currency balances (admin diagnostics only).
 */
export async function getWinlibBalances() {
  return winlibRequest("/balances");
}

/**
 * Normalize a withdrawal response so callers can store a stable reference.
 * @param {unknown} payload
 */
export function normalizeWinlibWithdrawal(payload) {
  const p =
    payload && typeof payload === "object"
      ? /** @type {Record<string, any>} */ (payload).data ||
        /** @type {Record<string, any>} */ (payload).withdrawal ||
        /** @type {Record<string, any>} */ (payload).payout ||
        /** @type {Record<string, any>} */ (payload)
      : {};

  return {
    id: p.id ? String(p.id) : null,
    reference: p.reference ? String(p.reference) : null,
    status: p.status ? String(p.status) : null,
    amount: p.amount ?? null,
    currency: p.currency || null,
    raw: payload,
  };
}

/**
 * Verify `X-Winlib-Signature` — hex HMAC-SHA256 of `timestamp + "." + rawBody`.
 * @param {{ rawBody: string; timestamp: string; signature: string; secret?: string }} input
 */
export function verifyWinlibSignature({ rawBody, timestamp, signature, secret }) {
  const key = secret || process.env.WINLIB_WEBHOOK_SECRET;
  if (!key) return false;
  if (!/^\d+$/.test(String(timestamp || ""))) return false;
  if (!/^[a-f0-9]{64}$/i.test(String(signature || ""))) return false;

  const expected = crypto
    .createHmac("sha256", key)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();
  const provided = Buffer.from(String(signature), "hex");
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}
