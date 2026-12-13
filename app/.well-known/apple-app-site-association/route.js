import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Apple App Site Association file:
 * https://marketjunctionlib.store/.well-known/apple-app-site-association
 * Set APPLE_APP_ID (format TEAMID.com.marketjunction.store) in Vercel env
 * once the iOS app is registered in App Store Connect.
 */
export async function GET() {
  const appId = process.env.APPLE_APP_ID?.trim() || "";
  const body = {
    applinks: {
      apps: [],
      details: appId
        ? [
            {
              appIDs: [appId],
              components: [{ "/": "/*", comment: "All storefront paths open in the app" }],
            },
          ]
        : [],
    },
  };

  return NextResponse.json(body, {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
  });
}
