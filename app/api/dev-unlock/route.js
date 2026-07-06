import { NextResponse } from "next/server";
import { getUnlockKey, LOCKDOWN_COOKIES } from "@/lib/site-lockdown";

export const dynamic = "force-dynamic";

/** Sets a bypass cookie for the primary developer only. */
export async function GET(request) {
  const key = request.nextUrl.searchParams.get("key") || "";
  const expected = getUnlockKey();

  if (!expected || key !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(LOCKDOWN_COOKIES.bypass, expected, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
