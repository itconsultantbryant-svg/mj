"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldCheck, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { OtpVerifyForm } from "@/components/auth/otp-verify-form";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { credentialSignIn } from "@/hooks/use-credential-sign-in";
import { getSession } from "next-auth/react";

const PORTAL_HOME = {
  admin: "/admin/dashboard",
  seller: "/seller/dashboard",
  delivery: "/delivery/dashboard",
  customer: "/",
};

function portalHomeForParam(param) {
  return PORTAL_HOME[param] || "/dashboard";
}

function LoginScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [identifier, setIdentifier] = useState(searchParams.get("identifier") || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOtp, setShowOtp] = useState(() => {
    if (searchParams.get("verified") === "1") return false;
    return (
      searchParams.get("verify") === "1" ||
      Boolean(searchParams.get("identifier") && searchParams.get("role"))
    );
  });

  const requestedCallback = searchParams.get("callbackUrl") || "";
  const roleParam = searchParams.get("role") || "";

  const googleCallback = useMemo(() => {
    if (roleParam === "seller") return "/seller/dashboard";
    if (roleParam === "admin") return "/admin/dashboard";
    if (roleParam === "delivery") return "/delivery/dashboard";
    if (requestedCallback.startsWith("/") && !requestedCallback.startsWith("//")) {
      return requestedCallback;
    }
    return "/";
  }, [roleParam, requestedCallback]);

  const passwordCallback = useMemo(() => {
    const prefix = { admin: "/admin/", seller: "/seller/", delivery: "/delivery/" }[roleParam];
    if (prefix) return requestedCallback.startsWith(prefix) ? requestedCallback : portalHomeForParam(roleParam);
    return requestedCallback.startsWith("/") && !requestedCallback.startsWith("//")
      ? requestedCallback
      : "/";
  }, [roleParam, requestedCallback]);

  useEffect(() => {
    if (searchParams.get("verified") === "1") {
      setNotice("Account verified. Sign in with your password.");
    }
    if (searchParams.get("pending") === "1") {
      setNotice("Your account was created. Verify your code, then sign in.");
    }
  }, [searchParams]);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    const res = await credentialSignIn("credentials", {
      email: identifier.trim(),
      password,
      callbackUrl: passwordCallback,
    });
    if (!res.ok) {
      setLoading(false);
      setError("Invalid email/phone or password. New here? Create an account below, or verify your code if you just registered.");
      return;
    }
    // Land on the right portal home when no specific callback was requested.
    const session = await getSession().catch(() => null);
    const role = session?.user?.role;
    const home = role ? PORTAL_HOME[role] : null;
    if (home && passwordCallback === "/") {
      router.replace(home);
    }
  }

  return (
    <AuthShell portal="customer">
      <Card className="border-0 bg-white/95 shadow-2xl shadow-primary/10 ring-1 ring-black/5 backdrop-blur-sm">
        <CardContent className="pt-6">
          <div className="mb-5 text-center">
            <h1 className="font-display text-xl font-extrabold tracking-tight text-market-ink">
              Welcome to Market Junction
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              One sign-in for shoppers, sellers, delivery partners and admins.
            </p>
          </div>

          <GoogleSignInButton callbackUrl={googleCallback} />

          <div className="my-4 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-market-line" />
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">or</span>
            <span className="h-px flex-1 bg-market-line" />
          </div>

          {showOtp ? (
            <div className="space-y-4">
              <OtpVerifyForm
                identifier={identifier}
                role="customer"
                onIdentifierChange={setIdentifier}
                onVerified={() => {
                  setShowOtp(false);
                  setNotice("Account verified. Enter your password to sign in.");
                }}
              />
              <button
                type="button"
                onClick={() => setShowOtp(false)}
                className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="identifier">Email or phone number</Label>
                <Input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder="you@example.com or +231…"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
              <PasswordInput
                id="password"
                label="Password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {notice ? (
                <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
                  {notice}
                </p>
              ) : null}
              {error ? (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
              <Button className="h-11 w-full text-base" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Signing in…
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground hover:underline">
                  Forgot password?
                </Link>
                <button
                  type="button"
                  onClick={() => setShowOtp(true)}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden />
                  Verify with a code
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 flex flex-col gap-2 border-t pt-4 text-center text-sm text-muted-foreground">
            <p>
              New to Market Junction?{" "}
              <Link href="/register" className="font-semibold text-primary hover:underline">
                Create a customer account
              </Link>
            </p>
            <p>
              <Link href="/seller/register" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                <Store className="h-3.5 w-3.5" aria-hidden />
                Open a shop and start selling
              </Link>
            </p>
            <p>
              Delivering orders?{" "}
              <Link href="/delivery/register" className="font-semibold text-primary hover:underline">
                Register a delivery company
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Loading…
        </div>
      }
    >
      <LoginScreen />
    </Suspense>
  );
}
