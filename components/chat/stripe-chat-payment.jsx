"use client";

import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

function InChatStripeForm({ orderCode, provider, onPaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handlePay() {
    if (!stripe || !elements) return;
    setBusy(true);
    setError("");
    const returnUrl = `${window.location.origin}/order-success?code=${encodeURIComponent(orderCode)}${
      provider === "winlib" ? "&provider=winlib" : ""
    }`;
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
    });
    setBusy(false);
    if (stripeError) {
      setError(stripeError.message || "Payment could not be completed.");
      return;
    }
    onPaid();
  }

  return (
    <div className="space-y-2">
      <PaymentElement />
      {error && <p className="text-[10px] text-accent">{error}</p>}
      <Button
        type="button"
        size="sm"
        className="w-full bg-primary text-primary-foreground text-[11px]"
        disabled={!stripe || !elements || busy}
        onClick={handlePay}
      >
        {busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
        Pay securely with Stripe
      </Button>
      <p className="text-[10px] text-muted-foreground">
        Card details go directly to Stripe. Never type a PIN or one-time code here.
      </p>
    </div>
  );
}

/**
 * Provider-hosted card payment embedded in the assistant conversation.
 * Pass `publishableKey` when using a Winlib-managed Stripe account.
 */
export function StripeChatPayment({ clientSecret, orderCode, onPaid, publishableKey, provider }) {
  const [stripePromise, setStripePromise] = useState(null);
  const publicKey = publishableKey || process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY;

  useEffect(() => {
    if (publicKey) setStripePromise(loadStripe(publicKey));
  }, [publicKey]);

  if (!publicKey || !clientSecret) {
    return (
      <p className="text-[10px] text-muted-foreground">
        Card payment is not configured. Choose another available payment method.
      </p>
    );
  }
  if (!stripePromise) {
    return (
      <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Loading secure card payment…
      </p>
    );
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <InChatStripeForm orderCode={orderCode} provider={provider} onPaid={onPaid} />
    </Elements>
  );
}
