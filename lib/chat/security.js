/**
 * Chat safety helpers.
 *
 * Payment PINs and one-time codes must only be entered in the payment
 * provider's own interface. These helpers keep them out of chat messages,
 * voice transcripts, uploads, and server logs.
 */

const CREDENTIAL_PATTERNS = [
  /\b(?:payment|card|bank|mobile\s?money|mpesa|orange\s?money|airtel\s?money)?\s*(?:pin|passcode)\b/i,
  /\botp\b/i,
  /\bone[\s-]?time\s+(?:code|password|passcode)\b/i,
  /\b(?:verification|sms|confirmation)\s+code\b/i,
  /\bcode\s+(?:sent|texted|delivered)\s+to\s+(?:my|your)\s+phone\b/i,
];

/**
 * @param {string} text
 */
export function containsSensitiveCredential(text) {
  if (!text || typeof text !== "string") return false;
  return CREDENTIAL_PATTERNS.some((pattern) => pattern.test(text));
}

export const CREDENTIAL_SAFETY_MESSAGE =
  "I can't accept payment PINs, OTPs, or verification codes in chat, voice notes, or photos. " +
  "When you're ready to pay, continue to the secure payment provider page — only enter your PIN or code there.";
