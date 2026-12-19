"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCurrency } from "@/providers/currency-provider";
import { CurrencySwitcher } from "@/components/storefront/currency-switcher";
import { RateIndicator } from "@/components/shared/rate-indicator";
import { getVisitorKey } from "@/lib/analytics/track-client";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Package,
  Smartphone,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCartStore } from "@/store/cart-store";
import { useDeliveryLocation } from "@/hooks/use-delivery-location";
import { toast } from "sonner";

const STEPS = ["Delivery", "Payment", "Review"];
const MOBILE_MONEY_METHODS = ["mtn_mobile_money", "orange_money"];

function isMobileMoneyMethod(method) {
  return MOBILE_MONEY_METHODS.includes(method);
}

function StripePayStep({ orderCode, returnUrl, onPaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  async function handlePay() {
    if (!stripe || !elements) return;
    setBusy(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url:
          returnUrl ||
          `${typeof window !== "undefined" ? window.location.origin : ""}/order-success?code=${encodeURIComponent(orderCode)}`,
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message || "Payment failed");
      return;
    }
    onPaid();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Enter card details to pay securely with Stripe.</p>
      <PaymentElement />
      <Button type="button" className="w-full" size="lg" disabled={!stripe || busy} onClick={handlePay}>
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing…
          </>
        ) : (
          "Pay now"
        )}
      </Button>
    </div>
  );
}

const MOBILE_MONEY_STATUS_LABELS = {
  queued: "Waiting for the provider to accept the request…",
  submitting: "Sending the payment request…",
  requires_action: "Approve the payment prompt on your phone.",
  pending: "Waiting for the provider to confirm payment…",
  unknown: "The provider has not confirmed yet. Keep this page open.",
  succeeded: "Payment received.",
  failed: "Payment did not complete.",
};

function MobileMoneyPending({ info }) {
  const router = useRouter();
  const [status, setStatus] = useState(info.providerStatus || "pending");
  const [checking, setChecking] = useState(Boolean(info.winlib));

  useEffect(() => {
    if (!info.winlib || !info.reference) {
      setChecking(false);
      return;
    }

    let cancelled = false;
    let timer = null;

    async function poll() {
      try {
        const res = await fetch(
          `/api/payments/winlib/status?reference=${encodeURIComponent(info.reference)}&order=${encodeURIComponent(info.code)}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (cancelled) return;

        const next = json?.data?.status;
        if (next) setStatus(next);

        if (json?.data?.paymentStatus === "paid" || next === "succeeded") {
          setChecking(false);
          router.push(
            `/order-success?code=${encodeURIComponent(info.code)}&provider=winlib`,
          );
          return;
        }
        if (next === "failed") {
          setChecking(false);
          return;
        }
      } catch {
        // Keep polling; transient network errors are expected.
      }
    }

    poll();
    timer = setInterval(poll, 4000);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [info, router]);

  const failed = status === "failed";

  return (
    <div className="mx-auto max-w-lg space-y-6 py-12">
      <h1 className="text-2xl font-bold">
        {failed ? "Payment incomplete" : "Complete mobile money payment"}
      </h1>
      <p className="text-sm text-muted-foreground">Order {info.code}</p>
      <Card>
        <CardContent className="space-y-3 p-6 text-sm">
          {info.providerLabel ? (
            <p>
              <span className="font-medium">Payment method: </span>
              {info.providerLabel}
            </p>
          ) : null}
          {typeof info.amount === "number" ? (
            <p>
              <span className="font-medium">Amount: </span>
              {formatPrice(info.amount)}
            </p>
          ) : null}
          {info.reference ? (
            <div>
              <p className="font-medium">Payment reference</p>
              <p className="break-all font-mono text-sm">{info.reference}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Keep this reference for payment verification and support. Your receipt is available
                on the order confirmation page once the provider confirms.
              </p>
            </div>
          ) : null}
          <p className="leading-relaxed text-muted-foreground">{info.instructions}</p>
          {info.winlib ? (
            <p
              className={`flex items-center gap-2 text-sm font-medium ${
                failed ? "text-destructive" : "text-primary"
              }`}
              role="status"
              aria-live="polite"
            >
              {checking && !failed ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              {MOBILE_MONEY_STATUS_LABELS[status] || "Checking payment status…"}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              After you pay, Market Junction will confirm your order. You can track it anytime.
            </p>
          )}
        </CardContent>
      </Card>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild>
          <Link href={`/order-success?code=${encodeURIComponent(info.code)}&provider=winlib`}>
            View order
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href={`/track-order?code=${encodeURIComponent(info.code)}`}>Track order</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/products">Continue shopping</Link>
        </Button>
      </div>
    </div>
  );
}

function CardPreparing({ info, onReady }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer = null;
    let attempts = 0;

    async function poll() {
      try {
        const res = await fetch(
          `/api/payments/winlib/status?reference=${encodeURIComponent(info.reference)}&order=${encodeURIComponent(info.code)}`,
          { cache: "no-store" },
        );
        const json = await res.json();
        if (cancelled) return;

        const data = json?.data || {};
        if (data.clientSecret && data.publishableKey) {
          onReady(data.clientSecret, data.publishableKey, info.code);
          return;
        }
        if (data.paymentStatus === "paid" || data.status === "succeeded") {
          router.push(`/order-success?code=${encodeURIComponent(info.code)}&provider=winlib`);
          return;
        }
        if (data.status === "failed" || data.paymentStatus === "failed") {
          setFailed(true);
          return;
        }

        attempts += 1;
        if (attempts >= 30) {
          setFailed(true);
          return;
        }
        timer = setTimeout(poll, 2000);
      } catch {
        if (cancelled) return;
        attempts += 1;
        if (attempts >= 30) {
          setFailed(true);
          return;
        }
        timer = setTimeout(poll, 2000);
      }
    }

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [info, onReady, router]);

  return (
    <div className="mx-auto max-w-lg space-y-6 py-12 text-center">
      {failed ? null : (
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" aria-hidden />
      )}
      <h1 className="text-2xl font-bold">
        {failed ? "Card payment could not start" : "Preparing secure card payment…"}
      </h1>
      <p className="text-sm text-muted-foreground">Order {info.code}</p>
      {info.reference ? (
        <p className="break-all font-mono text-xs text-muted-foreground">
          Payment reference: {info.reference}
        </p>
      ) : null}
      {failed ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href={`/order-success?code=${encodeURIComponent(info.code)}&provider=winlib`}>
              View order
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/checkout">Try again</Link>
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          This usually takes a few seconds. Keep this page open.
        </p>
      )}
    </div>
  );
}

export function CheckoutWizard() {
  const { format: formatPrice } = useCurrency();
  const router = useRouter();
  const { data: session, status } = useSession();
  const items = useCartStore((s) => s.items);
  const coupon = useCartStore((s) => s.coupon);
  const getSubtotal = useCartStore((s) => s.getSubtotal);
  const getDiscount = useCartStore((s) => s.getDiscount);
  const clearCart = useCartStore((s) => s.clearCart);

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [paymentPhone, setPaymentPhone] = useState("");
  const [addr, setAddr] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    country: "Liberia",
    zipCode: "",
    landmark: "",
    county: "",
  });
  const [deliveryCompanies, setDeliveryCompanies] = useState([]);
  const [storeDeliveries, setStoreDeliveries] = useState([]);
  const [deliveryOption, setDeliveryOption] = useState("");
  const locationEdited = useRef(false);
  const deliveryOptionEdited = useRef(false);
  const [deliverySpeed, setDeliverySpeed] = useState(/** @type {"standard"|"express"} */ ("standard"));
  const [paymentMethod, setPaymentMethod] = useState(
    /** @type {"cod"|"bank"|"stripe"|"paypal"|"wallet"|"winlib_card"|"mtn_mobile_money"|"orange_money"} */ ("cod"),
  );
  const [paymentOptions, setPaymentOptions] = useState(
    /** @type {{ id: string; displayName: string; available?: boolean }[]} */ ([
      { id: "cod", displayName: "Cash on delivery" },
      { id: "bank", displayName: "Bank transfer" },
    ]),
  );
  const [walletBalance, setWalletBalance] = useState(/** @type {number | null} */ (null));
  const [deliveryType, setDeliveryType] = useState(/** @type {"shipping"|"pickup"} */ ("shipping"));
  const [pickupPoints, setPickupPoints] = useState([]);
  const [pickupPointId, setPickupPointId] = useState("");
  const [stripeCtx, setStripeCtx] = useState(
    /** @type {{ clientSecret: string; orderCode: string; stripePromise: any; provider: "stripe"|"winlib" } | null} */ (null),
  );
  const [mobileMoneyInfo, setMobileMoneyInfo] = useState(
    /** @type {{ reference: string; instructions: string; code: string; winlib?: boolean; providerStatus?: string; providerLabel?: string; amount?: number } | null} */ (null),
  );
  const [cardSetup, setCardSetup] = useState(
    /** @type {{ code: string; reference: string } | null} */ (null),
  );

  const handleCardReady = useCallback(
    async (clientSecret, publishableKey, orderCode) => {
      const winlibStripe = await loadStripe(publishableKey);
      if (!winlibStripe) {
        toast.error("Could not load secure card payment.");
        return;
      }
      setStripeCtx({
        clientSecret,
        orderCode,
        stripePromise: winlibStripe,
        provider: "winlib",
      });
      setCardSetup(null);
    },
    [],
  );

  const PAYMENT_DESC = {
    cod: "Pay when your order arrives.",
    bank: "You will receive transfer instructions by email.",
    stripe: "Visa, Mastercard, and more — secure checkout.",
    winlib_card: "Visa, Mastercard, and more — secure card form.",
    paypal: "Pay with your PayPal account.",
    wallet: "Use your store wallet balance.",
    mtn_mobile_money: "Approve the MTN MoMo prompt on your phone.",
    orange_money: "Approve the Orange Money prompt on your phone.",
  };

  const subtotal = getSubtotal();
  const discount = getDiscount();
  const { location: detectedLocation, detecting: detectingLocation } = useDeliveryLocation();
  const [deliveryKind, deliveryOptionId] = deliveryOption.split(":");
  const isStoreDelivery = deliveryKind === "store";
  const selectedDeliveryCompany = isStoreDelivery
    ? storeDeliveries.find((entry) => entry.id === deliveryOptionId)
    : deliveryCompanies.find((entry) => entry.id === deliveryOptionId);
  const carrierFee =
    deliveryType === "pickup" || !selectedDeliveryCompany
      ? 0
      : deliverySpeed === "express"
        ? selectedDeliveryCompany.expressFee
        : selectedDeliveryCompany.standardFee;
  const sellerIdsKey = useMemo(
    () => [...new Set(items.map((item) => item.sellerId).filter(Boolean))].join(","),
    [items],
  );
  const deliveryCharge =
    deliveryType === "pickup" ? 0 : (subtotal - discount >= 50 ? 0 : 5.99) + (carrierFee || 0);
  const total = Math.max(0, subtotal - discount + deliveryCharge);

  const stripePromise = useMemo(() => {
    const pk = process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY;
    if (!pk) return null;
    return loadStripe(pk);
  }, []);

  const isCustomer = session?.user?.role === "customer";

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?role=customer&callbackUrl=%2Fcheckout");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated" && isCustomer && session.user?.name) {
      const parts = String(session.user.name).trim().split(/\s+/);
      setAddr((a) => ({
        ...a,
        firstName: parts[0] || "",
        lastName: parts.slice(1).join(" ") || "",
      }));
    }
  }, [status, isCustomer, session?.user?.name]);

  useEffect(() => {
    setPaymentPhone((current) => (current.trim() ? current : addr.phone));
  }, [addr.phone]);

  useEffect(() => {
    fetch("/api/pickup-points")
      .then((r) => r.json())
      .then((j) => {
        const pts = j?.data?.points || [];
        setPickupPoints(pts);
        if (pts.length > 0) setPickupPointId((cur) => cur || pts[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!detectedLocation.county && !detectedLocation.city) return;
    // Follow live detections (IP then exact GPS, or a change via the location
    // bar) until the shopper edits the city/county fields themselves.
    if (locationEdited.current) return;
    setAddr((current) => ({
      ...current,
      city: detectedLocation.city || current.city,
      county: detectedLocation.county || current.county,
      country: detectedLocation.country || current.country || "Liberia",
    }));
  }, [detectedLocation.county, detectedLocation.city, detectedLocation.country]);

  useEffect(() => {
    const county = addr.county.trim();
    const city = addr.city.trim();
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (sellerIdsKey) params.set("sellerIds", sellerIdsKey);
      if (county) params.set("county", county);
      if (city) params.set("city", city);

      fetch(`/api/delivery-options?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((j) => {
          const companies = j?.data?.companies || [];
          const stores = j?.data?.storeDeliveries || [];
          setDeliveryCompanies(companies);
          setStoreDeliveries(stores);
          setDeliveryOption((current) => {
            const [kind, id] = String(current || "").split(":");
            // Keep an explicit shopper choice while it is still available.
            if (deliveryOptionEdited.current) {
              if (kind === "company" && companies.some((c) => c.id === id)) return current;
              if (kind === "store" && stores.some((s) => s.id === id)) return current;
            }
            // Otherwise follow the delivery location: prefer a provider that
            // covers it, then the nearest available provider, then store delivery.
            const covering = companies.find((c) => c.coversLocation);
            if (covering) return `company:${covering.id}`;
            if (companies[0]) return `company:${companies[0].id}`;
            if (stores[0]) return `store:${stores[0].id}`;
            return "";
          });
        })
        .catch(() => {});
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [sellerIdsKey, addr.county, addr.city]);

  useEffect(() => {
    fetch("/api/payment-methods")
      .then((r) => r.json())
      .then((j) => {
        const methods = (j?.data?.methods || []).filter((m) => m.available !== false);
        if (methods.length > 0) {
          setPaymentOptions(methods.map((m) => ({ id: m.id, displayName: m.displayName, available: m.available !== false })));
          setPaymentMethod((cur) => {
            if (methods.some((m) => m.id === cur)) return cur;
            return methods[0].id;
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isCustomer) {
      setWalletBalance(null);
      return;
    }
    fetch("/api/customer/profile")
      .then((r) => r.json())
      .then((j) => {
        if (!j?.success) return;
        if (typeof j.data?.walletBalance === "number") {
          setWalletBalance(j.data.walletBalance);
        }
        if (j.data?.phone) {
          setAddr((a) => (a.phone.trim() ? a : { ...a, phone: j.data.phone }));
        }
      })
      .catch(() => {});
  }, [isCustomer, status]);

  const visiblePaymentOptions = useMemo(
    () =>
      paymentOptions.filter(
        (m) => m.available !== false && (m.id !== "wallet" || isCustomer),
      ),
    [paymentOptions, isCustomer],
  );

  useEffect(() => {
    if (!visiblePaymentOptions.some((m) => m.id === paymentMethod) && visiblePaymentOptions.length > 0) {
      setPaymentMethod(/** @type {typeof paymentMethod} */ (visiblePaymentOptions[0].id));
    }
  }, [visiblePaymentOptions, paymentMethod]);

  if (cardSetup) {
    return <CardPreparing info={cardSetup} onReady={handleCardReady} />;
  }

  if (mobileMoneyInfo) {
    return <MobileMoneyPending info={mobileMoneyInfo} />;
  }

  if (!items.length && !stripeCtx) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <Package className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">Add something before checking out.</p>
        <Button className="mt-8" asChild>
          <Link href="/products">Browse products</Link>
        </Button>
      </div>
    );
  }

  function validateDelivery() {
    const a = addr;
    if (!a.firstName.trim() || !a.lastName.trim() || !a.phone.trim()) {
      toast.error("Please enter your name and phone");
      return false;
    }
    if (deliveryType === "pickup") {
      if (!pickupPointId) {
        toast.error("Please select a pickup location");
        return false;
      }
    } else if (!a.address.trim() || !a.city.trim() || !a.country.trim()) {
      toast.error("Please complete all required address fields");
      return false;
    }
    return true;
  }

  function validatePayment() {
    if (isMobileMoneyMethod(paymentMethod) && paymentPhone.replace(/\D/g, "").length < 9) {
      toast.error("Enter the mobile money number that will approve the payment");
      return false;
    }
    if (paymentMethod === "wallet" && walletBalance != null && walletBalance < total) {
      toast.error("Your wallet balance is lower than the order total");
      return false;
    }
    return true;
  }

  const selectedPickup = pickupPoints.find((p) => p.id === pickupPointId);

  async function placeOrder() {
    setSubmitting(true);
    try {
      const vk = getVisitorKey();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(vk ? { "X-Visitor-Key": vk } : {}),
        },
        credentials: "same-origin",
        body: JSON.stringify({
          deliveryType,
          pickupPointId: deliveryType === "pickup" ? pickupPointId : null,
          deliveryCompanyId:
            deliveryType === "shipping" && !isStoreDelivery ? deliveryOptionId || null : null,
          storeDeliveryId:
            deliveryType === "shipping" && isStoreDelivery ? deliveryOptionId || null : null,
          deliverySpeed: deliveryType === "shipping" ? deliverySpeed : "standard",
          paymentMethod,
          shippingAddress: addr,
          paymentPhone: isMobileMoneyMethod(paymentMethod) ? paymentPhone.trim() : null,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          coupon: coupon || null,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        const fieldErrors = json.errors || json.details;
        const detail =
          fieldErrors && typeof fieldErrors === "object" && !Array.isArray(fieldErrors)
            ? Object.entries(fieldErrors)
                .flatMap(([field, messages]) =>
                  (Array.isArray(messages) ? messages : [messages]).map((m) => `${field}: ${m}`),
                )
                .join(" · ")
            : "";
        toast.error(detail || json.error || "Checkout failed");
        setSubmitting(false);
        return;
      }
      const { code, clientSecret, publishableKey, approvalUrl, mobileMoney, deliveryPin } =
        json.data;
      if (json.data.paymentStatus === "paid") {
        clearCart();
        toast.success("Payment received");
        const pin = deliveryPin || json.data?.deliveryPin;
        const pinQ = pin ? `&pin=${encodeURIComponent(pin)}` : "";
        router.push(`/order-success?code=${encodeURIComponent(code)}${pinQ}`);
        return;
      }
      if (mobileMoney) {
        clearCart();
        if (mobileMoney.paid) {
          toast.success("Payment received");
          router.push(`/order-success?code=${encodeURIComponent(code)}&provider=winlib`);
          return;
        }
        if (mobileMoney.paymentLink) {
          toast.success("Redirecting to secure mobile money checkout…");
          window.location.href = mobileMoney.paymentLink;
          return;
        }
        setMobileMoneyInfo({
          reference: mobileMoney.reference,
          instructions: mobileMoney.instructions,
          code,
          winlib: Boolean(mobileMoney.winlib),
          providerStatus: mobileMoney.providerStatus || (mobileMoney.failed ? "failed" : "pending"),
          providerLabel: mobileMoney.provider,
          amount: Number(json.data.total),
        });
        setSubmitting(false);
        toast[mobileMoney.failed ? "error" : "success"](
          mobileMoney.failed
            ? "Payment was not completed"
            : "Order created — complete mobile money payment",
        );
        return;
      }
      if (paymentMethod === "paypal") {
        if (!approvalUrl) {
          toast.error("Could not start PayPal. Check PayPal credentials.");
          setSubmitting(false);
          return;
        }
        window.location.href = approvalUrl;
        return;
      }
      if (paymentMethod === "winlib_card") {
        if (clientSecret && publishableKey) {
          const winlibStripe = await loadStripe(publishableKey);
          if (!winlibStripe) {
            toast.error("Could not load secure card payment.");
            setSubmitting(false);
            return;
          }
          setStripeCtx({
            clientSecret,
            orderCode: code,
            stripePromise: winlibStripe,
            provider: "winlib",
          });
          setSubmitting(false);
          return;
        }

        const reference = json.data.winlibCard?.reference;
        if (reference) {
          setCardSetup({ code, reference });
          setSubmitting(false);
          toast.success("Order created — preparing secure card payment");
          return;
        }

        toast.error("Could not start card payment. Please try again.");
        setSubmitting(false);
        return;
      }
      if (paymentMethod === "stripe") {
        if (!stripePromise) {
          toast.error("Stripe is not configured (missing publishable key).");
          setSubmitting(false);
          return;
        }
        if (!clientSecret) {
          toast.error("Could not start card payment. Configure STRIPE_SECRET_KEY on the server.");
          setSubmitting(false);
          return;
        }
        setStripeCtx({
          clientSecret,
          orderCode: code,
          stripePromise,
          provider: "stripe",
        });
        setSubmitting(false);
        return;
      }
      clearCart();
      toast.success("Order placed");
      const pin = deliveryPin || json.data?.deliveryPin;
      const pinQ = pin ? `&pin=${encodeURIComponent(pin)}` : "";
      router.push(`/order-success?code=${encodeURIComponent(code)}${pinQ}`);
    } catch {
      toast.error("Network error");
    }
    setSubmitting(false);
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-7">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Checkout</h1>
          <p className="mt-1 text-sm text-muted-foreground">Secure delivery details and payment in a few steps.</p>
        </div>

        {stripeCtx?.stripePromise ? (
          <Card className="border-border/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Card payment</CardTitle>
              <p className="text-sm text-muted-foreground">Order {stripeCtx.orderCode}</p>
            </CardHeader>
            <CardContent>
              <Elements stripe={stripeCtx.stripePromise} options={{ clientSecret: stripeCtx.clientSecret }}>
                <StripePayStep
                  orderCode={stripeCtx.orderCode}
                  returnUrl={`${typeof window !== "undefined" ? window.location.origin : ""}/order-success?code=${encodeURIComponent(stripeCtx.orderCode)}${
                    stripeCtx.provider === "winlib" ? "&provider=winlib" : ""
                  }`}
                  onPaid={() => {
                    clearCart();
                    router.push(
                      `/order-success?code=${encodeURIComponent(stripeCtx.orderCode)}${
                        stripeCtx.provider === "winlib" ? "&provider=winlib" : ""
                      }`,
                    );
                  }}
                />
              </Elements>
            </CardContent>
          </Card>
        ) : (
          <>
            <nav aria-label="Checkout steps" className="mb-8 flex items-center gap-2 text-sm">
              {STEPS.map((label, i) => (
                <div key={label} className="flex flex-1 items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className={`hidden font-medium sm:inline ${i === step ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
                  {i < STEPS.length - 1 ? <div className="hidden h-px flex-1 bg-border sm:block" /> : null}
                </div>
              ))}
            </nav>

            {step === 0 ? (
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="border-b bg-muted/30 px-6 py-4">
                  <CardTitle className="text-base font-semibold">Delivery</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5 p-6">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        deliveryType === "shipping"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                          : "border-border/80"
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery"
                        className="mt-1"
                        checked={deliveryType === "shipping"}
                        onChange={() => setDeliveryType("shipping")}
                      />
                      <span>
                        <span className="flex items-center gap-2 font-medium">
                          <MapPin className="h-4 w-4" />
                          Deliver to address
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          Standard delivery to your door.
                        </span>
                      </span>
                    </label>
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        deliveryType === "pickup"
                          ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                          : "border-border/80"
                      } ${pickupPoints.length === 0 ? "pointer-events-none opacity-50" : ""}`}
                    >
                      <input
                        type="radio"
                        name="delivery"
                        className="mt-1"
                        checked={deliveryType === "pickup"}
                        disabled={pickupPoints.length === 0}
                        onChange={() => setDeliveryType("pickup")}
                      />
                      <span>
                        <span className="flex items-center gap-2 font-medium">
                          <Store className="h-4 w-4" />
                          Pick up in store
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {pickupPoints.length > 0 ? "Free — collect from a pickup point." : "No pickup points available."}
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="fn">First name</Label>
                      <Input id="fn" value={addr.firstName} onChange={(e) => setAddr({ ...addr, firstName: e.target.value })} autoComplete="given-name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ln">Last name</Label>
                      <Input id="ln" value={addr.lastName} onChange={(e) => setAddr({ ...addr, lastName: e.target.value })} autoComplete="family-name" />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="ph">Phone</Label>
                      <Input id="ph" value={addr.phone} onChange={(e) => setAddr({ ...addr, phone: e.target.value })} autoComplete="tel" />
                    </div>
                  </div>

                  {deliveryType === "pickup" ? (
                    <div className="space-y-3 rounded-lg border border-primary/15 bg-primary/5 p-4">
                      <Label htmlFor="pickup">Pickup location</Label>
                      {pickupPoints.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No pickup points are configured yet.</p>
                      ) : (
                        <select
                          id="pickup"
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          value={pickupPointId}
                          onChange={(e) => setPickupPointId(e.target.value)}
                        >
                          {pickupPoints.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.city}, {p.country}
                            </option>
                          ))}
                        </select>
                      )}
                      {selectedPickup ? (
                        <div className="text-sm text-muted-foreground">
                          <p className="font-medium text-foreground">{selectedPickup.name}</p>
                          <p>{selectedPickup.address}</p>
                          <p>
                            {selectedPickup.city}, {selectedPickup.country}
                          </p>
                          {selectedPickup.hours ? <p>Hours: {selectedPickup.hours}</p> : null}
                          {selectedPickup.phone ? <p>Phone: {selectedPickup.phone}</p> : null}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="ad">Delivery address</Label>
                          <Input id="ad" value={addr.address} onChange={(e) => setAddr({ ...addr, address: e.target.value })} autoComplete="street-address" />
                        </div>
                        <div className="space-y-2 sm:col-span-2">
                          <Label htmlFor="lm">Landmark</Label>
                          <Input id="lm" placeholder="Near JFK Hospital, etc." value={addr.landmark} onChange={(e) => setAddr({ ...addr, landmark: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ct">City</Label>
                          <Input id="ct" value={addr.city} onChange={(e) => { locationEdited.current = true; setAddr({ ...addr, city: e.target.value }); }} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="cy">County</Label>
                          <Input id="cy" value={addr.county} onChange={(e) => { locationEdited.current = true; setAddr({ ...addr, county: e.target.value }); }} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="st">State / region</Label>
                          <Input id="st" value={addr.state} onChange={(e) => setAddr({ ...addr, state: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="co">Country</Label>
                          <Input id="co" value={addr.country} onChange={(e) => setAddr({ ...addr, country: e.target.value })} autoComplete="country" />
                        </div>
                      </div>
                      <div className="space-y-3 rounded-lg border p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium">Delivery company</p>
                          <p className="text-[11px] text-muted-foreground">
                            {detectingLocation
                              ? "Detecting your location…"
                              : detectedLocation.county
                                ? `Auto-selected for ${detectedLocation.city ? `${detectedLocation.city}, ` : ""}${detectedLocation.county}`
                                : "Choose where you are delivering to"}
                          </p>
                        </div>
                        {deliveryCompanies.length === 0 && storeDeliveries.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No delivery partners available yet.</p>
                        ) : (
                          <select
                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            value={deliveryOption}
                            onChange={(e) => {
                              deliveryOptionEdited.current = true;
                              setDeliveryOption(e.target.value);
                            }}
                          >
                            {deliveryCompanies.length > 0 ? (
                              <optgroup label="Delivery partners">
                                {deliveryCompanies.map((c) => (
                                  <option key={`company:${c.id}`} value={`company:${c.id}`}>
                                    {c.name} — Standard {formatPrice(Number(c.standardFee || 0))} / Express {formatPrice(Number(c.expressFee || 0))}
                                    {c.coversLocation === false ? " (nearest available)" : ""}
                                  </option>
                                ))}
                              </optgroup>
                            ) : null}
                            {storeDeliveries.length > 0 ? (
                              <optgroup label="Store delivery">
                                {storeDeliveries.map((s) => (
                                  <option key={`store:${s.id}`} value={`store:${s.id}`}>
                                    {s.name} — Standard {formatPrice(Number(s.standardFee || 0))} / Express {formatPrice(Number(s.expressFee || 0))}
                                  </option>
                                ))}
                              </optgroup>
                            ) : null}
                          </select>
                        )}
                        {detectedLocation.county ? (
                          <p className="text-[11px] text-muted-foreground">
                            Delivery location is auto-filled from your current location. You can change it in
                            the location bar above or by editing the city and county fields.
                          </p>
                        ) : null}
                        <div className="flex gap-4 text-sm">
                          <label className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="speed"
                              checked={deliverySpeed === "standard"}
                              onChange={() => setDeliverySpeed("standard")}
                            />
                            Standard
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="speed"
                              checked={deliverySpeed === "express"}
                              onChange={() => setDeliverySpeed("express")}
                            />
                            Express
                          </label>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            ) : null}

            {step === 1 ? (
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="border-b bg-muted/30 px-6 py-4">
                  <CardTitle className="text-base font-semibold">Payment method</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 p-6">
                  {visiblePaymentOptions.map((m) => (
                    <label
                      key={m.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition hover:border-primary/40 ${
                        paymentMethod === m.id ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border/80 bg-card"
                      }`}
                    >
                      <input
                        type="radio"
                        name="pay"
                        className="mt-1"
                        checked={paymentMethod === m.id}
                        onChange={() => setPaymentMethod(/** @type {typeof paymentMethod} */ (m.id))}
                      />
                      <span className="flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2 font-medium">
                          <span>{m.displayName}</span>
                          {m.id === "wallet" && walletBalance != null ? (
                            <span className="text-xs font-normal tabular-nums text-muted-foreground">
                              Balance: {formatPrice(walletBalance)}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {PAYMENT_DESC[m.id] || "Secure payment via Market Junction."}
                        </span>
                        {m.id === "wallet" ? (
                          <span className="mt-1 block text-xs">
                            <Link href="/dashboard/wallet" className="font-medium text-primary hover:underline">
                              Add money to your wallet
                            </Link>
                          </span>
                        ) : null}
                      </span>
                    </label>
                  ))}

                  <div className="rounded-xl border border-primary/15 bg-primary/5 p-4">
                    {isMobileMoneyMethod(paymentMethod) ? (
                      <div className="space-y-3">
                        <p className="flex items-center gap-2 text-sm font-semibold">
                          <Smartphone className="h-4 w-4 text-primary" aria-hidden />
                          {paymentMethod === "orange_money" ? "Orange Money number" : "MTN MoMo number"}
                        </p>
                        <div className="space-y-2">
                          <Label htmlFor="pay-phone" className="sr-only">
                            Mobile money number
                          </Label>
                          <Input
                            id="pay-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="+231 77 000 0000"
                            value={paymentPhone}
                            onChange={(e) => setPaymentPhone(e.target.value)}
                          />
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            The provider will send a {formatPrice(total)} approval prompt to this
                            number. Approve it on your phone. Enter your PIN or one-time code only
                            in the provider prompt — never on this page or in chat.
                          </p>
                        </div>
                      </div>
                    ) : paymentMethod === "winlib_card" || paymentMethod === "stripe" ? (
                      <p className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <span>
                          After you review the order, a secure card form appears here for Visa and
                          Mastercard. Your card details go directly to the payment provider, not
                          Market Junction.
                        </span>
                      </p>
                    ) : paymentMethod === "paypal" ? (
                      <p className="text-sm text-muted-foreground">
                        You will be redirected to PayPal after reviewing the order.
                      </p>
                    ) : paymentMethod === "wallet" ? (
                      <p className="text-sm text-muted-foreground">
                        {formatPrice(total)} will be deducted from your wallet immediately when you
                        place the order.
                      </p>
                    ) : paymentMethod === "bank" ? (
                      <p className="text-sm text-muted-foreground">
                        Place the order, then use the order code as your bank-transfer reference.
                        Your order is confirmed after the transfer is matched.
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Pay {formatPrice(total)} in cash when your order is delivered.
                      </p>
                    )}
                  </div>

                  {!process.env.NEXT_PUBLIC_STRIPE_PUBLIC_KEY && paymentMethod === "stripe" ? (
                    <p className="text-xs text-amber-600">Stripe publishable key is not configured — choose another method or add NEXT_PUBLIC_STRIPE_PUBLIC_KEY.</p>
                  ) : null}
                  {paymentMethod === "wallet" && walletBalance != null && walletBalance < total ? (
                    <p className="text-sm text-amber-600" role="status">
                      Your wallet balance is {formatPrice(walletBalance)}, which is less than the {formatPrice(total)} order total.{" "}
                      <Link href="/dashboard/wallet" className="font-medium text-primary hover:underline">
                        Add money
                      </Link>{" "}
                      or choose another method.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            {step === 2 ? (
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="border-b bg-muted/30 px-6 py-4">
                  <CardTitle className="text-base font-semibold">Review</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-6 text-sm">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {deliveryType === "pickup" ? "Pickup" : "Deliver to"}
                    </p>
                    <p className="mt-1 font-medium">
                      {addr.firstName} {addr.lastName} · {addr.phone}
                    </p>
                    {deliveryType === "pickup" && selectedPickup ? (
                      <p className="text-muted-foreground">
                        {selectedPickup.name} — {selectedPickup.address}, {selectedPickup.city}
                      </p>
                    ) : (
                      <p className="text-muted-foreground">
                        {addr.address}, {addr.city} {addr.state} {addr.zipCode}, {addr.country}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Payment</p>
                    <p className="mt-1 capitalize">
                      {paymentOptions.find((m) => m.id === paymentMethod)?.displayName || paymentMethod}
                    </p>
                    {isMobileMoneyMethod(paymentMethod) ? (
                      <p className="mt-1 text-muted-foreground">{paymentPhone}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    Your details are sent over HTTPS and stored for fulfillment only.
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button type="button" variant="outline" disabled={step === 0 || submitting} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
              {step < 2 ? (
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (step === 0 && !validateDelivery()) return;
                    if (step === 1 && !validatePayment()) return;
                    setStep((s) => s + 1);
                  }}
                >
                  Continue
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" size="lg" className="min-w-[10rem]" disabled={submitting} onClick={placeOrder}>
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Placing order…
                    </>
                  ) : (
                    "Place order"
                  )}
                </Button>
              )}
            </div>
          </>
        )}
      </div>

      <aside className="lg:col-span-5">
        <Card className="sticky top-24 border-border/80 shadow-sm lg:top-28">
          <CardHeader className="border-b bg-muted/30">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Order summary</CardTitle>
              <CurrencySwitcher size="sm" />
            </div>
            <RateIndicator />
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <ul className="max-h-56 space-y-3 overflow-y-auto pr-1 text-sm">
              {items.map((i) => (
                <li key={`${i.productId}-${i.variantId ?? "x"}`} className="flex justify-between gap-3">
                  <span className="min-w-0 flex-1 truncate">
                    {i.name} <span className="text-muted-foreground">×{i.quantity}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatPrice(i.price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-2 border-t pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              {discount > 0 ? (
                <div className="flex justify-between text-emerald-600">
                  <span>Coupon</span>
                  <span className="tabular-nums">−{formatPrice(discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span className="tabular-nums">{deliveryCharge === 0 ? "Free" : formatPrice(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(total)}</span>
              </div>
            </div>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/cart">Edit cart</Link>
            </Button>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
