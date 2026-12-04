"use client";

import { useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

function CardFields({ buttonLabel, returnUrl, onConfirmed }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  async function handlePay() {
    if (!stripe || !elements) return;
    setBusy(true);
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });
      if (error) {
        toast.error(error.message || "Card payment failed");
        return;
      }
      if (paymentIntent?.status === "requires_payment_method") {
        toast.error("Card payment was not completed. Try another card.");
        return;
      }
      onConfirmed?.(paymentIntent);
    } catch (error) {
      toast.error(error?.message || "Card payment failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PaymentElement />
      <Button type="button" className="w-full" size="lg" disabled={!stripe || busy} onClick={handlePay}>
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            Processing…
          </>
        ) : (
          buttonLabel
        )}
      </Button>
    </div>
  );
}

/**
 * Stripe Payment Element for a Winlib-created card collection.
 *
 * @param {{ clientSecret: string; publishableKey: string; returnUrl: string; buttonLabel?: string; onConfirmed?: (paymentIntent: any) => void }} props
 */
export function WinlibCardPayment({
  clientSecret,
  publishableKey,
  returnUrl,
  buttonLabel = "Pay now",
  onConfirmed,
}) {
  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey],
  );

  if (!stripePromise || !clientSecret) {
    return (
      <p className="text-sm text-muted-foreground">
        The secure card form is not ready yet. Keep this page open while we prepare it.
      </p>
    );
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <CardFields buttonLabel={buttonLabel} returnUrl={returnUrl} onConfirmed={onConfirmed} />
    </Elements>
  );
}
