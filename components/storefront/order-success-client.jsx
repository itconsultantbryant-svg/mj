"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Package,
  ReceiptText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getVisitorKey } from "@/lib/analytics/track-client";

function StatusBadge({ status, label }) {
  const variant =
    status === "paid"
      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
      : status === "failed"
        ? "bg-destructive/15 text-destructive"
        : "bg-amber-500/15 text-amber-700 dark:text-amber-400";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${variant}`}>
      {label || status}
    </span>
  );
}

function ReceiptRow({ label, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 py-2.5 last:border-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="min-w-0 max-w-full break-words text-right text-sm font-medium text-foreground">
        {children}
      </dd>
    </div>
  );
}

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code") || "—";
  const deliveryPin = searchParams.get("pin");
  const redirectStatus = searchParams.get("redirect_status");
  const paymentIntent = searchParams.get("payment_intent");
  const provider = searchParams.get("provider");

  const [paymentNote, setPaymentNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [winlibFailed, setWinlibFailed] = useState(false);
  const [receipt, setReceipt] = useState(/** @type {Record<string, any> | null} */ (null));
  const [receiptError, setReceiptError] = useState("");
  const [copied, setCopied] = useState(false);

  const loadReceipt = useCallback(async () => {
    if (!code || code === "—") return null;
    try {
      const res = await fetch(`/api/orders/receipt?code=${encodeURIComponent(code)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setReceipt(json.data);
        setReceiptError("");
        return json.data;
      }
      setReceiptError(res.status === 401 ? "signin" : "unavailable");
    } catch {
      setReceiptError("unavailable");
    }
    return null;
  }, [code]);

  useEffect(() => {
    loadReceipt();
  }, [loadReceipt]);

  useEffect(() => {
    if (provider !== "winlib" || !code || code === "—") return;

    let cancelled = false;
    let timer = null;
    let attempts = 0;
    setConfirming(true);

    async function poll() {
      try {
        const res = await fetch(`/api/payments/winlib/status?order=${encodeURIComponent(code)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (cancelled) return;

        const data = json?.data || {};
        const paymentStatus = data.paymentStatus;
        const status = data.status;
        if (data.receipt) setReceipt(data.receipt);

        if (paymentStatus === "paid" || status === "succeeded") {
          setPaymentNote("Payment received — thank you.");
          setConfirming(false);
          loadReceipt();
          return;
        }
        if (status === "failed" || paymentStatus === "failed") {
          setWinlibFailed(true);
          setPaymentNote(
            "Payment did not complete. You can try again from your order or contact support with your reference.",
          );
          setConfirming(false);
          loadReceipt();
          return;
        }

        attempts += 1;
        if (attempts >= 40) {
          setConfirming(false);
          setPaymentNote("Payment is still processing. We will update your order shortly.");
          loadReceipt();
          return;
        }
        timer = setTimeout(poll, 3000);
      } catch {
        if (cancelled) return;
        attempts += 1;
        if (attempts >= 40) {
          setConfirming(false);
          setPaymentNote("We could not check payment just now. Use track order to see the latest status.");
          return;
        }
        timer = setTimeout(poll, 3000);
      }
    }

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [provider, code, loadReceipt]);

  useEffect(() => {
    if (!code || code === "—") return;
    const vk = getVisitorKey();
    if (!vk) return;
    fetch("/api/analytics/purchase", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Visitor-Key": vk,
      },
      credentials: "same-origin",
      body: JSON.stringify({ orderCode: code }),
    }).catch(() => {});
  }, [code]);

  useEffect(() => {
    if (!paymentIntent || !code || code === "—") return;

    let cancelled = false;
    setConfirming(true);

    fetch("/api/payments/stripe/confirm-return", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentIntentId: paymentIntent, orderCode: code }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success && json.data?.status === "paid") {
          setPaymentNote("Card payment received — thank you.");
          loadReceipt();
        } else if (redirectStatus === "failed") {
          setPaymentNote("Card payment did not complete. You can track the order or contact support.");
        } else if (json.data?.status === "processing") {
          setPaymentNote("Payment is processing. We will update your order shortly.");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setConfirming(false);
      });

    return () => {
      cancelled = true;
    };
  }, [paymentIntent, code, redirectStatus, loadReceipt]);

  const failed = redirectStatus === "failed" || winlibFailed || receipt?.paymentStatus === "failed";
  const paid = receipt?.isPaid || receipt?.paymentStatus === "paid";

  async function copyReference() {
    if (!receipt?.reference) return;
    try {
      await navigator.clipboard.writeText(receipt.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard may be unavailable; the reference is already on screen. */
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6 lg:py-20">
      <div
        className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
          failed ? "bg-destructive/15 text-destructive" : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        }`}
      >
        {failed ? <AlertCircle className="h-9 w-9" aria-hidden /> : <CheckCircle2 className="h-9 w-9" aria-hidden />}
      </div>
      <h1 className="mt-6 text-2xl font-bold tracking-tight md:text-3xl">
        {failed ? "Order placed — payment incomplete" : "Thank you for your order"}
      </h1>
      <p className="mt-3 text-pretty text-sm text-muted-foreground md:text-base">
        {failed
          ? "Your order was created but the payment did not go through. Use track order to check status or try again from your order."
          : paid
            ? "Your payment is confirmed. Your receipt and payment reference are below."
            : "We have received your order. Your receipt updates automatically when the provider confirms payment."}
      </p>
      {confirming ? (
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Confirming payment…
        </p>
      ) : paymentNote ? (
        <p
          className={`mt-3 text-sm font-medium ${
            failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"
          }`}
          role="status"
          aria-live="polite"
        >
          {paymentNote}
        </p>
      ) : null}

      <Card className="mt-8 border-border/80 text-left shadow-sm">
        <CardContent className="flex items-start gap-4 p-5 sm:p-6">
          <Package className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Order code</p>
            <p className="mt-1 break-all font-mono text-lg font-semibold tracking-tight text-foreground">{code}</p>
            <p className="mt-2 text-xs text-muted-foreground">Save this code for your records and support requests.</p>
            {deliveryPin ? (
              <p className="mt-3 text-sm">
                <span className="font-medium text-foreground">Delivery PIN: </span>
                <span className="font-mono font-semibold">{deliveryPin}</span>
                <span className="block text-xs text-muted-foreground">Use this PIN to confirm delivery when your order arrives.</span>
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {receipt ? (
        <Card className="mt-4 border-border/80 text-left shadow-sm">
          <CardContent className="p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <ReceiptText className="h-4 w-4 text-primary" aria-hidden />
                Payment receipt
              </p>
              <StatusBadge
                status={receipt.paymentStatus}
                label={receipt.paymentStatusLabel}
              />
            </div>
            <dl>
              <ReceiptRow label="Receipt no.">
                <span className="font-mono">{receipt.receiptNumber}</span>
              </ReceiptRow>
              <ReceiptRow label="Payment reference">
                {receipt.reference ? (
                  <span className="inline-flex max-w-full items-center gap-2">
                    <span className="break-all font-mono text-xs">{receipt.reference}</span>
                    <button
                      type="button"
                      onClick={copyReference}
                      className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label="Copy payment reference"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Waiting for provider</span>
                )}
              </ReceiptRow>
              <ReceiptRow label="Method">{receipt.methodLabel}</ReceiptRow>
              <ReceiptRow label="Provider">{receipt.providerLabel}</ReceiptRow>
              <ReceiptRow label="Amount">
                ${Number(receipt.amount || 0).toFixed(2)} {receipt.currency || "USD"}
              </ReceiptRow>
              <ReceiptRow label={receipt.isPaid ? "Paid on" : "Created"}>
                {new Date(receipt.paidAt || receipt.createdAt || Date.now()).toLocaleString()}
              </ReceiptRow>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Keep this payment reference for verification and support. Never share your payment PIN
              or one-time code with anyone.
            </p>
          </CardContent>
        </Card>
      ) : receiptError === "signin" ? (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link
            href={`/login?role=customer&callbackUrl=${encodeURIComponent(`/order-success?code=${code}`)}`}
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>{" "}
          to view your payment receipt and reference.
        </p>
      ) : null}

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button size="lg" asChild>
          <Link href={`/track-order?code=${encodeURIComponent(code)}`}>Track this order</Link>
        </Button>
        {receipt?.orderId ? (
          <Button size="lg" variant="outline" asChild>
            <Link href={`/dashboard/orders/${receipt.orderId}`}>View order details</Link>
          </Button>
        ) : null}
        <Button size="lg" variant="outline" asChild>
          <Link href="/products">Continue shopping</Link>
        </Button>
      </div>
    </div>
  );
}

export function OrderSuccessClient() {
  return (
    <Suspense fallback={<p className="py-20 text-center text-muted-foreground">Loading…</p>}>
      <OrderSuccessContent />
    </Suspense>
  );
}
