import { prisma } from "@/lib/prisma";

export const ASSISTANT_SETTING_KEYS = [
  "greeting_enabled",
  "greeting_delay_ms",
  "greeting_frequency_hours",
  "follow_up_enabled",
  "follow_up_delay_ms",
  "escalation_enabled",
  "support_email",
  "support_url",
  "failed_payment_followup",
];

const DEFAULTS = {
  greeting_enabled: "true",
  greeting_delay_ms: "10000",
  greeting_frequency_hours: "24",
  follow_up_enabled: "true",
  follow_up_delay_ms: "45000",
  escalation_enabled: "true",
  support_email: "",
  support_url: "",
  failed_payment_followup: "true",
};

function boolean(value, fallback) {
  if (value == null || value === "") return fallback;
  return String(value).toLowerCase() === "true";
}

function number(value, fallback, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

/**
 * Public-safe assistant behavior settings. Values are always clamped so a
 * bad admin entry cannot flood customers with prompts.
 */
export async function getAssistantSettings() {
  const rows = await prisma.setting.findMany({
    where: { group: "assistant", key: { in: ASSISTANT_SETTING_KEYS } },
  });
  const raw = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const get = (key) => raw[key] ?? DEFAULTS[key];

  return {
    greetingEnabled: boolean(get("greeting_enabled"), true),
    greetingDelayMs: number(get("greeting_delay_ms"), 10000, 3000, 120000),
    greetingFrequencyHours: number(get("greeting_frequency_hours"), 24, 1, 720),
    followUpEnabled: boolean(get("follow_up_enabled"), true),
    followUpDelayMs: number(get("follow_up_delay_ms"), 45000, 10000, 600000),
    escalationEnabled: boolean(get("escalation_enabled"), true),
    supportEmail: String(get("support_email") || "").trim(),
    supportUrl: String(get("support_url") || "").trim(),
    failedPaymentFollowup: boolean(get("failed_payment_followup"), true),
  };
}

/** @param {Awaited<ReturnType<typeof getAssistantSettings>>} settings */
export function greetingConfig(settings) {
  return {
    enabled: settings.greetingEnabled,
    delayMs: settings.greetingDelayMs,
    frequencyHours: settings.greetingFrequencyHours,
    followUpEnabled: settings.followUpEnabled,
    followUpDelayMs: settings.followUpDelayMs,
    supportEmail: settings.supportEmail,
    supportUrl: settings.supportUrl,
  };
}
