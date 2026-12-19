import { NextResponse } from "next/server";
import { getUsdLrdRate } from "@/lib/exchange-rate";

export const dynamic = "force-dynamic";

/** Daily USD→LRD rate for the currency switcher (fetches once per day). */
export async function GET() {
  try {
    const data = await getUsdLrdRate({ allowStale: true });
    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Rate unavailable" },
      { status: 503 }
    );
  }
}
