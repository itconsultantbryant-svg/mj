import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret, isProductionEnv } from "@/lib/auth-secret";
import { getUnlockKey, isSiteDown, LOCKDOWN_COOKIES } from "@/lib/site-lockdown";

const LOCKDOWN_ALLOW = new Set(["/site-unavailable", "/gone", "/api/site-hold", "/api/dev-unlock"]);

function hasDevBypass(req) {
  const key = getUnlockKey();
  if (!key) return false;
  return req.cookies.get(LOCKDOWN_COOKIES.bypass)?.value === key;
}

function isHoldExpired(req) {
  return req.cookies.get(LOCKDOWN_COOKIES.expired)?.value === "1";
}

function handleSiteLockdown(req) {
  if (!isSiteDown() || hasDevBypass(req)) return null;

  const { pathname } = req.nextUrl;

  if (isHoldExpired(req)) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  if (LOCKDOWN_ALLOW.has(pathname)) {
    return NextResponse.next();
  }

  return NextResponse.rewrite(new URL("/site-unavailable", req.url));
}

export async function middleware(req) {
  const lockdown = handleSiteLockdown(req);
  if (lockdown) return lockdown;

  const { pathname } = req.nextUrl;
  const token = await getToken({
    req,
    secret: getAuthSecret(),
    secureCookie: isProductionEnv(),
  });
  const role = token?.role;

  if (pathname.startsWith("/admin")) {
    if (pathname.startsWith("/admin/login")) return NextResponse.next();
    if (role !== "admin") {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  if (pathname.startsWith("/seller")) {
    if (
      pathname.startsWith("/seller/login") ||
      pathname.startsWith("/seller/register")
    ) {
      return NextResponse.next();
    }
    if (role !== "seller") {
      return NextResponse.redirect(new URL("/seller/login", req.url));
    }
  }

  if (pathname.startsWith("/dashboard")) {
    if (role !== "customer") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  if (pathname.startsWith("/delivery")) {
    if (pathname.startsWith("/delivery/login") || pathname.startsWith("/delivery/register")) {
      return NextResponse.next();
    }
    if (role !== "delivery") {
      return NextResponse.redirect(new URL("/delivery/login", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
