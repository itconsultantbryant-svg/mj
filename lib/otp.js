import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getAuthSecret } from "@/lib/auth-secret";
import { sendTemplateEmail } from "@/lib/email";
import { sendSms, isSmsConfigured } from "@/lib/sms";

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 6;

export const OTP_ROLES = ["customer", "seller", "delivery"];

/** @param {string} value */
export function isEmailIdentifier(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

/** Normalize a Liberian or international phone number to E.164. */
export function normalizePhone(value) {
  if (!value?.trim()) return null;
  let p = value.trim().replace(/[^\d+]/g, "");
  if (!p) return null;
  if (!p.startsWith("+")) {
    if (p.startsWith("231")) p = `+${p}`;
    else if (p.startsWith("0")) p = `+231${p.slice(1)}`;
    else p = `+${p}`;
  }
  const digits = p.replace(/\D/g, "");
  return digits.length >= 9 ? `+${digits}` : null;
}

/** @param {string} raw */
export function normalizeIdentifier(raw) {
  const value = String(raw || "").trim();
  if (!value) return null;
  if (isEmailIdentifier(value)) return value.toLowerCase();
  return normalizePhone(value);
}

/** @param {string} identifier */
export function identifierKind(identifier) {
  return isEmailIdentifier(identifier) ? "email" : "phone";
}

function hashCode(code) {
  return crypto
    .createHmac("sha256", getAuthSecret() || "market-junction-otp-secret")
    .update(String(code))
    .digest("hex");
}

function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

/**
 * Create and deliver a fresh one-time code. Old unused codes for the same
 * identifier + role are invalidated so only the newest code works.
 *
 * @param {{ identifier: string; role: string; name?: string | null }} params
 */
export async function issueOtp({ identifier, role, name }) {
  const normalized = normalizeIdentifier(identifier);
  if (!normalized) throw new Error("INVALID_IDENTIFIER");
  if (!OTP_ROLES.includes(role)) throw new Error("INVALID_ROLE");

  const code = generateCode();
  const kind = identifierKind(normalized);

  await prisma.otpCode.deleteMany({ where: { identifier: normalized, role } });
  await prisma.otpCode.create({
    data: {
      identifier: normalized,
      role,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });

  let sent = false;
  let channel = kind;
  try {
    if (kind === "email") {
      const result = await sendTemplateEmail({
        to: normalized,
        subject: `Your ${role} verification code`,
        template: "otp-code.hbs",
        data: { name: name || "", role, code },
      });
      sent = Boolean(result?.sent);
    } else {
      if (isSmsConfigured()) {
        const result = await sendSms({
          to: normalized,
          body: `Your Market Junction ${role} verification code is ${code}. It expires in 10 minutes. Never share it.`,
        });
        sent = Boolean(result?.sent);
      }
    }
  } catch (error) {
    console.error("[otp] delivery failed", error);
  }

  if (!sent) {
    // Never expose one-time codes in responses, logs, chat, voice, or uploads.
    // Operators should configure SMTP/SMS before enabling production signups.
    console.warn(
      `[otp] delivery unavailable for ${role} (${kind}); configure SMTP/SMS to send verification codes.`,
    );
  }

  // Never echo one-time codes in production, even if OTP_ECHO_CODE=true is
  // set in the environment. Echoing is a local-development aid only.
  const devEcho =
    process.env.NODE_ENV !== "production" && process.env.OTP_ECHO_CODE !== "false";

  return {
    identifier: normalized,
    kind,
    sent,
    channel,
    delivery: sent ? channel : "unavailable",
    expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
    ...(devEcho ? { devCode: code } : {}),
  };
}

/**
 * Verify a submitted code. Returns the normalized identifier on success.
 *
 * @param {{ identifier: string; role: string; code: string }} params
 */
export async function verifyOtp({ identifier, role, code }) {
  const normalized = normalizeIdentifier(identifier);
  const submitted = String(code || "").replace(/\D/g, "");
  if (!normalized) return { ok: false, reason: "invalid_identifier" };
  if (!OTP_ROLES.includes(role)) return { ok: false, reason: "invalid_role" };
  if (submitted.length !== 6) return { ok: false, reason: "invalid_code" };

  const row = await prisma.otpCode.findFirst({
    where: {
      identifier: normalized,
      role,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!row) return { ok: false, reason: "expired" };
  if (row.attempts >= MAX_ATTEMPTS) {
    await prisma.otpCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    return { ok: false, reason: "too_many_attempts" };
  }

  const matches = crypto.timingSafeEqual(
    Buffer.from(row.codeHash),
    Buffer.from(hashCode(submitted))
  );

  if (!matches) {
    await prisma.otpCode.update({
      where: { id: row.id },
      data: { attempts: { increment: 1 } },
    });
    return { ok: false, reason: "invalid_code" };
  }

  await prisma.otpCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
  return { ok: true, identifier: normalized, kind: identifierKind(normalized) };
}
