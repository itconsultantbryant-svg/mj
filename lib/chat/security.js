/**
 * Chat safety helpers.
 *
 * Payment PINs and one-time codes must only be entered in the payment
 * provider's own interface. These helpers keep actual secrets out of chat
 * messages, voice transcripts, uploads, and server logs while still allowing
 * customers to ask how verification works.
 */

const CODE = String.raw`\d{4,8}`;

const CREDENTIAL_PATTERNS = [
  // "my card PIN is 1234", "payment pin: 1234", "passcode 123456"
  new RegExp(
    String.raw`\b(?:payment|card|bank|mobile\s?money|mpesa|orange\s?money|mtn\s?money|airtel\s?money)?\s*(?:pin|passcode)\b[^\n]{0,24}?\b${CODE}\b`,
    "i",
  ),
  // "OTP 123456", "verification code: 1234", "one-time password is 123456"
  new RegExp(
    String.raw`\b(?:otp|one[\s-]?time\s+(?:code|password|passcode)|(?:verification|sms|confirmation)\s+code)\b[^\n]{0,24}?\b${CODE}\b`,
    "i",
  ),
  // "123456 is my OTP", "1234 was the code"
  new RegExp(
    String.raw`\b${CODE}\b[^\n]{0,16}?\b(?:otp|pin|passcode|verification\s+code|one[\s-]?time\s+code)\b`,
    "i",
  ),
  // Explicit secret sharing
  /\b(?:my|the)\s+(?:pin|passcode|otp|verification\s+code|one[\s-]?time\s+code)\s+(?:is|:|=)\s*\d{3,8}\b/i,
  /\b(?:my|the)\s+password\s+(?:is|:|=)\s*(?!not\b|wrong\b|incorrect\b|missing\b|lost\b|expired\b|reset\b)\S+/i,
  /\bcode\s+(?:sent|texted|delivered)\s+to\s+(?:my|your)\s+phone\b/i,
  // A bare 4-8 digit message is almost certainly a code being pasted in.
  /^\s*\d{4,8}\s*$/,
];

/**
 * @param {string} text
 */
export function containsSensitiveCredential(text) {
  if (!text || typeof text !== "string") return false;
  return CREDENTIAL_PATTERNS.some((pattern) => pattern.test(text));
}

export const CREDENTIAL_SAFETY_MESSAGE =
  "I can't accept payment PINs, OTPs, verification codes, or passwords in chat, voice notes, or photos. " +
  "When you're ready to pay or verify, continue to the secure provider page — only enter your PIN or code there.";
