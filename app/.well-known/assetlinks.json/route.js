import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Digital Asset Links for the Android (TWA/Capacitor) app:
 * https://marketjunctionlib.store/.well-known/assetlinks.json
 * Set PLAY_SHA256_FINGERPRINT (from Play Console / your signing key) and
 * PLAY_PACKAGE_NAME (default com.marketjunction.store) in Vercel env.
 */
export async function GET() {
  const fingerprints = (process.env.PLAY_SHA256_FINGERPRINT || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const body = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: process.env.PLAY_PACKAGE_NAME?.trim() || "com.marketjunction.store",
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];

  return NextResponse.json(body, {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
  });
}
