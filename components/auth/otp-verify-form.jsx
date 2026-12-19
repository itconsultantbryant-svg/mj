"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Shared 6-digit OTP verification form used by registration and the
 * centralized login page.
 *
 * @param {{
 *   identifier: string;
 *   role: "customer" | "seller" | "delivery";
 *   onVerified?: (data: any) => void;
 *   onIdentifierChange?: (value: string) => void;
 *   compact?: boolean;
 *   initialDevCode?: string;
 * }} props
 */
export function OtpVerifyForm({
  identifier,
  role,
  onVerified,
  onIdentifierChange,
  compact = false,
  initialDevCode = "",
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [devCode, setDevCode] = useState(initialDevCode);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, role, code }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Verification failed");
        return;
      }
      setNotice(json.data?.message || "Account verified.");
      onVerified?.(json.data);
    } catch {
      setError("Could not verify the code. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resending) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/auth/otp/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, role }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Could not resend the code");
        return;
      }
      if (json.data?.devCode) {
        setDevCode(json.data.devCode);
        setNotice("A new verification code is shown below.");
      } else {
        setNotice("A new code has been sent.");
      }
    } catch {
      setError("Could not resend the code. Try again shortly.");
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!compact ? (
        <div className="flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/5 p-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <p className="text-sm leading-relaxed text-muted-foreground">
            Enter the 6-digit code we sent to <strong className="text-foreground">{identifier}</strong>. Codes
            expire after 10 minutes and are never requested in chat, voice, or support.
          </p>
        </div>
      ) : null}

      {onIdentifierChange ? (
        <div className="space-y-2">
          <Label htmlFor="otp-identifier">Email or phone</Label>
          <Input
            id="otp-identifier"
            value={identifier}
            onChange={(e) => onIdentifierChange(e.target.value)}
            autoComplete="username"
            inputMode="email"
            required
          />
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="otp-code">Verification code</Label>
        <Input
          id="otp-code"
          ref={inputRef}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          required
          className="h-12 text-center text-xl font-semibold tracking-[0.45em]"
        />
      </div>

      {devCode ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <p>
            Test mode — your verification code is{" "}
            <strong className="font-mono text-sm tracking-[0.3em]">{devCode}</strong>
          </p>
          <button
            type="button"
            onClick={() => setCode(devCode)}
            className="mt-1 font-semibold text-amber-900 underline underline-offset-2"
          >
            Use this code
          </button>
        </div>
      ) : null}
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

      <Button type="submit" className="h-11 w-full text-base" disabled={busy || code.length !== 6}>
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying…
          </>
        ) : (
          "Verify and continue"
        )}
      </Button>
      <button
        type="button"
        onClick={resend}
        disabled={resending}
        className="w-full text-center text-sm font-medium text-primary hover:underline disabled:opacity-60"
      >
        {resending ? "Sending a new code…" : "Resend code"}
      </button>
    </form>
  );
}
