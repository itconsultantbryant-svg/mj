import { NextResponse } from "next/server";
import { isSiteDown } from "@/lib/site-lockdown";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Keeps client requests pending during the site hold window. */
export async function GET() {
  if (!isSiteDown()) {
    return NextResponse.json({ ok: true });
  }

  await sleep(55000);
  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
