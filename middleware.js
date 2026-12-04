import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret } from "@/lib/auth-secret";

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  // Match the cookie name NextAuth actually issued for this request instead
  // of assuming every production host is HTTPS (Vercel is, self-hosting may
  // not be). This prevents valid sessions from being ignored by middleware.
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const secureCookie = forwardedProto
    ? forwardedProto.split(",")[0].trim() === "https"
    : req.nextUrl.protocol === "https:";
  const token = await getToken({
    req,
    secret: getAuthSecret(),
    secureCookie,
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
  matcher: ["/admin/:path*", "/seller/:path*", "/dashboard/:path*", "/delivery/:path*"],
};
