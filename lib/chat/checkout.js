import crypto from "node:crypto";

const DEFAULT_QUOTE_TTL_MS = 10 * 60 * 1000;

function getSecret() {
  return (
    process.env.CHAT_CHECKOUT_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "market-junction-dev-checkout-secret"
  );
}

function payloadHash(payload) {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("base64url");
}

/**
 * Sign a time-limited checkout quote. The payload hash is included so the
 * confirm step cannot alter prices, fees, quantities, or destination.
 * @param {unknown} payload
 * @param {number} [ttlMs]
 */
export function signCheckoutQuote(payload, ttlMs = DEFAULT_QUOTE_TTL_MS) {
  const expiresAt = Date.now() + ttlMs;
  const hash = payloadHash(payload);
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(`${hash}|${expiresAt}`)
    .digest("base64url");
  return `${expiresAt}.${hash}.${signature}`;
}

/**
 * @param {unknown} payload
 * @param {string | null | undefined} token
 */
export function verifyCheckoutQuote(payload, token) {
  if (!token) return false;
  const [rawExpires, hash, signature] = String(token).split(".");
  const expiresAt = Number(rawExpires);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  if (hash !== payloadHash(payload)) return false;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(`${hash}|${expiresAt}`)
    .digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature || "");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * A short-lived token that lets the customer return to a provider-owned
 * payment screen for an order created from the assistant. It never contains
 * a PIN or OTP.
 * @param {{ orderId: string; orderCode: string; visitorKey: string }} input
 */
export function signPaymentHandoff({ orderId, orderCode, visitorKey }) {
  const expiresAt = Date.now() + 30 * 60 * 1000;
  const payload = `${orderId}|${orderCode}|${visitorKey}|${expiresAt}`;
  const signature = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${expiresAt}.${signature}`;
}

/**
 * @param {{ orderId: string; orderCode: string; visitorKey: string }} input
 * @param {string | null | undefined} token
 */
export function verifyPaymentHandoff({ orderId, orderCode, visitorKey }, token) {
  if (!token) return false;
  const [rawExpires, signature] = String(token).split(".");
  const expiresAt = Number(rawExpires);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const payload = `${orderId}|${orderCode}|${visitorKey}|${expiresAt}`;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature || "");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
