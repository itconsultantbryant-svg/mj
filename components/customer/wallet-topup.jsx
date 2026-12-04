"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WinlibCardPayment } from "@/components/payments/winlib-card-payment";

const METHODS = [
  { id: "mtn_mobile_money", label: "MTN Mobile Money" },
  { id: "orange_money", label: "Orange Money" },
  { id: "winlib_card", label: "Card (Visa / Mastercard)" },
];

const STATUS_LABELS = {
  queued: "Waiting for the provider to accept the request…",
  submitting: "Sending the payment request…",
  requires_action: "Approve the payment prompt on your phone.",
  pending: "Waiting for the provider to confirm payment…",
  unknown: "The provider has not confirmed yet. Keep this page open.",
  succeeded: "Payment received.",
  failed: "Payment did not complete.",
};

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

export function WalletTopUp({ balance, phone: savedPhone }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnReference = searchParams.get("topup");

  const [amount, setAmount] = useState("20");
  const [method, setMethod] = useState("mtn_mobile_money");
  const [phone, setPhone] = useState(savedPhone || "");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(
    /** @type {null | { type: "pending" | "card"; reference: string; provider?: string; clientSecret?: string|null; publishableKey?: string|null; status?: string; failed?: boolean }} */ (null),
  );

  const checkStatus = useCallback(async (reference) => {
    const res = await fetch(
      `/api/customer/wallet/topup/status?reference=${encodeURIComponent(reference)}`,
      { cache: "no-store" },
    );
    const json = await res.json().catch(() => ({}));
    if (!json.success) return null;
    return json.data;
  }, []);

  // Returning from a 3-D Secure card redirect.
  useEffect(() => {
    if (!returnReference) return;
    let cancelled = false;
    setStage({ type: "pending", reference: returnReference, status: "pending" });
    checkStatus(returnReference).then((data) => {
      if (cancelled || !data) return;
      if (data.paymentStatus === "paid") {
        toast.success("Wallet top-up received");
        router.replace("/dashboard/wallet");
        router.refresh();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [returnReference, checkStatus, router]);

  useEffect(() => {
    if (!stage?.reference || stage.failed) return;
    if (stage.type === "card" && stage.clientSecret) return;

    let cancelled = false;
    let timer = null;

    async function tick() {
      try {
        const data = await checkStatus(stage.reference);
        if (cancelled || !data) return;

        if (data.paymentStatus === "paid") {
          toast.success(`${money(data.balance)} is now available in your wallet`);
          setStage(null);
          router.refresh();
          return;
        }
        if (data.paymentStatus === "failed") {
          toast.error("The top-up did not complete. Try another method.");
          setStage((s) => (s ? { ...s, failed: true, status: "failed" } : s));
          return;
        }
        if (data.clientSecret && data.publishableKey) {
          setStage((s) =>
            s
              ? {
                  ...s,
                  type: "card",
                  clientSecret: data.clientSecret,
                  publishableKey: data.publishableKey,
                }
              : s,
          );
          return;
        }

        setStage((s) => (s ? { ...s, status: data.status || s.status } : s));
        timer = setTimeout(tick, 4000);
      } catch {
        if (!cancelled) timer = setTimeout(tick, 4000);
      }
    }

    tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [stage?.reference, stage?.type, stage?.clientSecret, stage?.failed, checkStatus, router]);

  async function startTopUp() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 1) {
      toast.error("Enter at least $1.00");
      return;
    }
    if (method !== "winlib_card" && phone.trim().length < 8) {
      toast.error("Enter the mobile money phone number");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/customer/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ amount: value, method, phone: phone.trim() || null }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not start the top-up");
        return;
      }

      const data = json.data;
      if (data.paid) {
        toast.success(`${money(data.balance)} is now available in your wallet`);
        setStage(null);
        router.refresh();
        return;
      }
      if (data.failed) {
        toast.error(data.instructions || "The top-up did not complete");
        return;
      }
      if (data.clientSecret && data.publishableKey) {
        setStage({
          type: "card",
          reference: data.reference,
          provider: data.provider,
          clientSecret: data.clientSecret,
          publishableKey: data.publishableKey,
        });
        return;
      }
      setStage({
        type: "pending",
        reference: data.reference,
        provider: data.provider,
        status: data.status || "pending",
      });
      toast.success(data.instructions || "Follow the prompt on your phone");
    } catch {
      toast.error("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-primary/15">
      <CardHeader className="border-b bg-muted/30">
        <CardTitle className="flex items-center gap-2 text-base">
          <Plus className="h-4 w-4" aria-hidden />
          Add money
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-6">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Wallet className="h-4 w-4" aria-hidden />
          Current balance: <span className="font-semibold text-foreground">{money(balance)}</span>
        </p>

        {stage ? (
          <div className="space-y-4 rounded-lg border bg-muted/20 p-4" role="status" aria-live="polite">
            <p className="text-sm font-medium">
              {stage.type === "card" ? "Card payment" : `Top-up via ${stage.provider || "provider"}`}
            </p>
            <p className="break-all font-mono text-xs text-muted-foreground">
              Reference: {stage.reference}
            </p>

            {stage.type === "card" && stage.clientSecret ? (
              <WinlibCardPayment
                clientSecret={stage.clientSecret}
                publishableKey={stage.publishableKey}
                buttonLabel="Add money"
                returnUrl={`${typeof window !== "undefined" ? window.location.origin : ""}/dashboard/wallet?topup=${encodeURIComponent(stage.reference)}`}
                onConfirmed={() => {
                  toast.success("Card submitted — confirming your top-up…");
                  setStage({
                    type: "pending",
                    reference: stage.reference,
                    provider: stage.provider,
                    status: "pending",
                  });
                }}
              />
            ) : stage.failed ? (
              <div className="space-y-2">
                <p className="text-sm text-destructive">The top-up did not complete.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setStage(null)}>
                  Try again
                </Button>
              </div>
            ) : (
              <p className="flex items-center gap-2 text-sm font-medium text-primary">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {STATUS_LABELS[stage.status] || "Checking payment status…"}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="topup-amount">Amount (USD)</Label>
              <Input
                id="topup-amount"
                type="number"
                min="1"
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {[10, 20, 50, 100].map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={Number(amount) === value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAmount(String(value))}
                  >
                    ${value}
                  </Button>
                ))}
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Pay with</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {METHODS.map((m) => (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                      method === m.id ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="topup-method"
                      checked={method === m.id}
                      onChange={() => setMethod(m.id)}
                    />
                    {m.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {method !== "winlib_card" ? (
              <div className="space-y-2">
                <Label htmlFor="topup-phone">Mobile money number</Label>
                <Input
                  id="topup-phone"
                  type="tel"
                  placeholder="+231 77 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
                <p className="text-xs text-muted-foreground">
                  You will receive an approval prompt on this phone.
                </p>
              </div>
            ) : null}

            <Button type="button" className="w-full" size="lg" disabled={busy} onClick={startTopUp}>
              {busy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Starting…
                </>
              ) : (
                `Add ${money(amount)}`
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
