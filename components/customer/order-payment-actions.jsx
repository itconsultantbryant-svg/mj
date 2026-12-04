"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WinlibCardPayment } from "@/components/payments/winlib-card-payment";

const METHODS = [
  { id: "winlib_card", label: "Card (Visa / Mastercard)" },
  { id: "mtn_mobile_money", label: "MTN Mobile Money" },
  { id: "orange_money", label: "Orange Money" },
  { id: "wallet", label: "Wallet balance" },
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

/**
 * Lets a signed-in customer settle an unpaid order after checkout.
 *
 * @param {{ orderId: string; code: string; total: number; phone?: string|null }} props
 */
export function OrderPaymentActions({ orderId, code, total, phone }) {
  const router = useRouter();
  const [method, setMethod] = useState("winlib_card");
  const [phoneNumber, setPhoneNumber] = useState(phone || "");
  const [balance, setBalance] = useState(/** @type {number|null} */ (null));
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(
    /** @type {null | { type: "pending" | "card"; reference: string; provider?: string; clientSecret?: string|null; publishableKey?: string|null; status?: string; failed?: boolean }} */ (null),
  );

  useEffect(() => {
    fetch("/api/customer/profile", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success && typeof j.data?.walletBalance === "number") {
          setBalance(j.data.walletBalance);
        }
      })
      .catch(() => {});
  }, []);

  const checkStatus = useCallback(async (reference) => {
    const res = await fetch(
      `/api/payments/winlib/status?reference=${encodeURIComponent(reference)}&order=${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    const json = await res.json().catch(() => ({}));
    if (!json.success) return null;
    return json.data;
  }, [code]);

  useEffect(() => {
    if (!stage?.reference || stage.failed) return;
    if (stage.type === "card" && stage.clientSecret) return;

    let cancelled = false;
    let timer = null;

    async function tick() {
      try {
        const data = await checkStatus(stage.reference);
        if (cancelled || !data) return;

        if (data.paymentStatus === "paid" || data.status === "succeeded") {
          toast.success("Payment received");
          setStage(null);
          router.refresh();
          return;
        }
        if (data.paymentStatus === "failed" || data.status === "failed") {
          toast.error("Payment did not complete. Try another method.");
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

  async function startPayment() {
    if (method !== "winlib_card" && method !== "wallet" && phoneNumber.trim().length < 8) {
      toast.error("Enter the mobile money phone number");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/customer/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          method,
          phone: method === "winlib_card" ? null : phoneNumber.trim() || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not start the payment");
        return;
      }

      const data = json.data;
      if (data.paid) {
        toast.success(data.instructions || "Payment received");
        setStage(null);
        router.refresh();
        return;
      }
      if (data.failed) {
        toast.error(data.instructions || "Payment did not complete");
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
    <Card className="border-primary/20">
      <CardHeader className="border-b bg-primary/5">
        <CardTitle className="flex items-center gap-2 text-base">
          <Lock className="h-4 w-4" aria-hidden />
          Complete payment · {money(total)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-6">
        {stage ? (
          <div className="space-y-4 rounded-lg border bg-muted/20 p-4" role="status" aria-live="polite">
            <p className="text-sm font-medium">
              {stage.type === "card" ? "Card payment" : `Payment via ${stage.provider || "provider"}`}
            </p>
            <p className="break-all font-mono text-xs text-muted-foreground">
              Reference: {stage.reference}
            </p>

            {stage.type === "card" && stage.clientSecret ? (
              <WinlibCardPayment
                clientSecret={stage.clientSecret}
                publishableKey={stage.publishableKey}
                buttonLabel={`Pay ${money(total)}`}
                returnUrl={`${typeof window !== "undefined" ? window.location.origin : ""}/dashboard/orders/${orderId}`}
                onConfirmed={() => {
                  toast.success("Card submitted — confirming payment…");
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
                <p className="text-sm text-destructive">Payment did not complete.</p>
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
            <div className="grid gap-2 sm:grid-cols-2">
              {METHODS.map((m) => (
                <label
                  key={m.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
                    method === m.id ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border/80"
                  }`}
                >
                  <input
                    type="radio"
                    name="order-payment-method"
                    checked={method === m.id}
                    onChange={() => setMethod(m.id)}
                  />
                  <span className="flex-1">{m.label}</span>
                  {m.id === "wallet" && balance != null ? (
                    <span className="text-xs tabular-nums text-muted-foreground">{money(balance)}</span>
                  ) : null}
                </label>
              ))}
            </div>

            {method !== "winlib_card" && method !== "wallet" ? (
              <div className="space-y-2">
                <Label htmlFor="order-pay-phone">Mobile money number</Label>
                <Input
                  id="order-pay-phone"
                  type="tel"
                  placeholder="+231 77 000 0000"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  autoComplete="tel"
                />
              </div>
            ) : null}

            {method === "wallet" && balance != null && balance < total ? (
              <p className="text-sm text-amber-600">
                Your wallet balance is {money(balance)}. Add money from your wallet page or choose another method.
              </p>
            ) : null}

            <Button type="button" className="w-full" size="lg" disabled={busy} onClick={startPayment}>
              {busy ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Starting…
                </>
              ) : (
                `Pay ${money(total)}`
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
