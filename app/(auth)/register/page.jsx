"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Phone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { AuthShell } from "@/components/auth/auth-shell";
import { PasswordInput } from "@/components/auth/password-input";
import { OtpVerifyForm } from "@/components/auth/otp-verify-form";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [devCode, setDevCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState("form");

  const usesPhone = /^[+\d][\d\s()-]{6,}$/.test(identifier.trim());

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    const res = await fetch("/api/customers/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, identifier, password }),
    });
    const json = await res.json();
    setLoading(false);
    if (!json.success) {
      setError(json.error || "Registration failed");
      return;
    }
    setDevCode(json.data?.devCode || "");
    setNotice(
      json.data?.sent
        ? `We sent a verification code to ${json.data.identifier}.`
        : json.data?.message || "Enter the verification code to activate your account.",
    );
    setStep("otp");
  }

  return (
    <AuthShell portal="register">
      <Card className="border-0 bg-white/95 shadow-2xl shadow-primary/10 ring-1 ring-black/5 backdrop-blur-sm">
        <CardContent className="pt-6">
          {step === "otp" ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-primary/15 bg-primary/5 p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4" aria-hidden /> Verify your account
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{notice}</p>
              </div>
              <OtpVerifyForm
                identifier={identifier}
                role="customer"
                initialDevCode={devCode}
                onIdentifierChange={setIdentifier}
                onVerified={() => {
                  router.push(
                    `/login?verified=1&identifier=${encodeURIComponent(identifier)}&role=customer`,
                  );
                }}
              />
              <button
                type="button"
                onClick={() => setStep("form")}
                className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                Use a different email or phone
              </button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="space-y-2">
                <Label htmlFor="name">Full name</Label>
                <Input
                  id="name"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="identifier">Email or phone number</Label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {usesPhone ? <Phone className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
                  </span>
                  <Input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    placeholder="you@example.com or +231 77 000 0000"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Use either an email address or a phone number — whichever you enter becomes your login.
                </p>
              </div>
              <PasswordInput
                id="password"
                label="Password"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <div className={cn("rounded-lg px-3 py-2 text-xs", error ? "bg-destructive/10 text-destructive" : "bg-muted/60 text-muted-foreground")}>
                {error || "We'll send a 6-digit code to verify your account immediately."}
              </div>
              <Button className="h-11 w-full text-base" type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating account…
                  </>
                ) : (
                  "Create account"
                )}
              </Button>
            </form>
          )}
          <p className="mt-6 border-t pt-4 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  );
}
