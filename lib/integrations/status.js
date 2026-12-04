import { isSmsConfigured } from "@/lib/sms";
import { isWebPushConfigured } from "@/lib/web-push";
import { isFlutterwaveConfigured } from "@/lib/flutterwave";
import { isPayPalConfigured } from "@/lib/paypal";
import { isWinlibConfigured, getWinlibEnvironment } from "@/lib/winlib";

/**
 * Which optional integrations are active (for admin dashboard & setup scripts).
 * Only booleans and variable names are exposed — never secret values.
 */
export function getIntegrationStatus() {
  const winlib = isWinlibConfigured();

  return {
    sms: {
      provider: winlib ? "winlib" : isSmsConfigured() ? "twilio" : null,
      configured: isSmsConfigured(),
      env: ["WINLIB_API_KEY", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"],
    },
    winlib: {
      configured: winlib,
      environment: getWinlibEnvironment(),
      env: ["WINLIB_API_KEY", "WINLIB_WEBHOOK_SECRET", "WINLIB_ENVIRONMENT"],
    },
    webPush: {
      configured: isWebPushConfigured(),
      env: ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"],
    },
    mobileMoney: {
      provider: winlib ? "winlib" : isFlutterwaveConfigured() ? "flutterwave" : "manual",
      configured: winlib || isFlutterwaveConfigured(),
      env: ["WINLIB_API_KEY", "FLUTTERWAVE_SECRET_KEY", "NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY"],
    },
    email: {
      configured: Boolean(process.env.SMTP_HOST),
      env: ["SMTP_HOST"],
    },
    assistant: {
      configured: Boolean(process.env.OPENAI_API_KEY),
      env: ["OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_TRANSCRIPTION_MODEL"],
    },
    imageSearch: {
      configured: Boolean(process.env.IMAGE_SEARCH_MODEL_ENDPOINT),
      env: ["IMAGE_SEARCH_MODEL_ENDPOINT"],
    },
    exchangeRate: {
      configured: Boolean(process.env.EXCHANGE_RATE_API_URL),
      env: ["EXCHANGE_RATE_API_URL"],
    },
    stripe: {
      configured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY),
      env: ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLIC_KEY"],
    },
    paypal: {
      configured: isPayPalConfigured(),
      env: ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"],
    },
  };
}
