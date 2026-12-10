"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldCheck, ShoppingBag, Store, Truck, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { OtpVerifyForm } from "@/components/auth/otp-verify-form";
import { credentialSignIn } from "@/hooks/use-credential-sign-in";
import { cn } from "@/lib/utils";

const ROLES = {
  customer: {
    label: "Customer",
    icon: ShoppingBag,
    provider: "customer-login",
    callback: "/",
    identifierLabel: "Email or phone number",
    placeholder: "you@example.com or +231…",
    registerHref: "/register",
    registerLabel: "Create a customer account",
  },
  seller: {
    label: "Seller",
    icon: Store,
    provider: "seller-login",
    callback: "/seller/dashboard",
    identifierLabel: "Seller email or phone",
    placeholder: "you@example.com or +231…",
    registerHref: "/seller/register",
    registerLabel: "Register your store",
  },
  admin: {
    label: "Admin",
    icon: Wrench,
    provider: "admin-login",
    callback: "/admin/dashboard",
    identifierLabel: "Admin email",
    placeholder: "admin@example.com",
    registerHref: null,
    registerLabel: null,
  },
  delivery: {
    label: "Delivery",
    icon: Truck,
    provider: "delivery-login",
    callback: "/delivery/dashboard",
    identifierLabel: "Company email",
    placeholder: "dispatch@example.com",
    registerHref: "/delivery/register",
    registerLabel: "Register a delivery company",
  },
};

function LoginScreen() {
  const searchParams = useSearchParams();
  const initialRole = ROLES[searchParams.get("role")] ? searchParams.get("role") : "customer";
  const [role, setRole] = useState(initialRole);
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

  const config = ROLES[role];
  const callbackUrl = useMemo(() => {
    const raw = searchParams.get("callbackUrl") || "";
    const portalDefaults = {
      admin: "/admin/dashboard",
      seller: "/seller/dashboard",
      delivery: "/delivery/dashboard",
    };
    const portalPrefixes = {
      admin: "/admin/",
      seller: "/seller/",
      delivery: "/delivery/",
    };
    const prefix = portalPrefixes[role];
    if (prefix) {
      // A stale customer-intent callback (e.g. /products or /checkout from
      // the wishlist/account links) must not override the portal home.
      return raw.startsWith(prefix) ? raw : portalDefaults[role];
    }
    return raw.startsWith("/") && !raw.startsWith("//") ? raw : config.callback;
  }, [searchParams, role, config.callback]);

  useEffect(() => {
    if (searchParams.get("verified") === "1") {
      setNotice("Account verified. Sign in with your password.");
    }
    if (searchParams.get("pending") === "1") {
      setNotice("Your account was created. Verify your code, then sign in.");
    }
  }, [searchParams]);

  function switchRole(next) {
    setRole(next);
    setError("");
    setNotice("");
    setShowOtp(false);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    const res = await credentialSignIn(config.provider, { email: identifier.trim(), password, callbackUrl });
    if (!res.ok) {
      setLoading(false);
      setError(
        role === "seller"
          ? "Invalid credentials, or verify your account with the code we sent."
          : "Invalid email/phone or password. If you just registered, verify your code below.",
      );
    }
  }

  return (
    <AuthShell portal={role === "customer" ? "customer" : role}>
      <Card className="border-0 bg-white/95 shadow-2xl shadow-primary/10 ring-1 ring-black/5 backdrop-blur-sm">
        <CardContent className="pt-6">
          <div className="mb-5 grid grid-cols-4 gap-1 rounded-xl bg-muted/60 p-1" role="tablist" aria-label="Account type">
            {Object.entries(ROLES).map(([key, item]) => {
              const Icon = item.icon;
              const active = key === role;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchRole(key)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] font-semibold transition sm:flex-row sm:justify-center sm:gap-1.5 sm:text-xs",
                    active ? "bg-white text-primary shadow-sm ring-1 ring-primary/10" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {item.label}
                </button>
              );
            })}
          </div>

          {showOtp ? (
            <div className="space-y-4">
              <OtpVerifyForm
                identifier={identifier}
                role={role === "admin" ? "customer" : role}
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
                <Label htmlFor="identifier">{config.identifierLabel}</Label>
                <Input
                  id="identifier"
                  type="text"
                  autoComplete="username"
                  placeholder={config.placeholder}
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
                  `Sign in as ${config.label.toLowerCase()}`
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
            {config.registerHref ? (
              <p>
                New here?{" "}
                <Link href={config.registerHref} className="font-semibold text-primary hover:underline">
                  {config.registerLabel}
                </Link>
              </p>
            ) : null}
            {role === "customer" ? (
              <p>
                Selling on Market Junction?{" "}
                <Link href="/seller/register" className="font-semibold text-primary hover:underline">
                  Open a shop
                </Link>
              </p>
            ) : null}
            {role !== "customer" ? (
              <p>
                Shopping instead?{" "}
                <button type="button" onClick={() => switchRole("customer")} className="font-semibold text-primary hover:underline">
                  Customer sign in
                </button>
              </p>
            ) : null}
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
