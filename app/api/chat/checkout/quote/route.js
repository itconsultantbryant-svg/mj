import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";
import { signCheckoutQuote } from "@/lib/chat/checkout";
import { getUsdLrdRate, usdToLrd } from "@/lib/exchange-rate";
import { GET as getPaymentMethods } from "@/app/api/payment-methods/route";

export const dynamic = "force-dynamic";

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(50),
  deliveryType: z.enum(["shipping", "pickup"]).default("shipping"),
  pickupPointId: z.string().optional().nullable(),
  deliveryCompanyId: z.string().optional().nullable(),
  deliverySpeed: z.enum(["standard", "express"]).default("standard"),
  displayCurrency: z.enum(["USD", "LRD"]).default("USD"),
  county: z.string().trim().max(80).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  coupon: z.string().trim().max(40).optional().default(""),
  idempotencyKey: z.string().min(8).max(120),
});

function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

/**
 * Backend-priced, time-limited cart quote. No client-supplied price is trusted.
 */
export async function POST(request) {
  try {
    const session = await auth();
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) return jsonError("Missing visitor key", [], 400);

    const customerId = session?.user?.role === "customer" ? session.user.id : null;
    await resolveVisitor(visitorKey, customerId);

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", [], 400);
    }
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid quote request", parsed.error.flatten().fieldErrors, 422);
    }
    const data = parsed.data;

    // Return the same quote when a client retries with the same key.
    const existing = await prisma.chatCheckoutIntent.findUnique({
      where: { id: data.idempotencyKey },
    });
    if (existing) {
      if (existing.visitorKey !== visitorKey) {
        return jsonError("This quote belongs to another session", [], 403);
      }
      if (existing.status === "pending" && existing.expiresAt > new Date()) {
        const payload = JSON.parse(existing.quotePayload);
        return jsonSuccess({
          ...payload,
          quoteToken: signCheckoutQuote(payload),
          reused: true,
        });
      }
      return jsonError("This quote has expired. Request a fresh quote.", [], 410);
    }

    const visibility = catalogProductVisibilityWhere();
    const lineItems = [];
    let merchandiseCents = 0;

    for (const item of data.items) {
      const product = await prisma.product.findFirst({
        where: { id: item.productId, ...visibility },
        include: {
          variants: { where: { isActive: true } },
          seller: { select: { id: true, commissionRate: true } },
        },
      });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");

      let unitCents = toCents(product.price);
      let variantId = null;
      if (item.variantId) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (!variant) throw new Error("VARIANT_NOT_FOUND");
        if (variant.stock < item.quantity) throw new Error("INSUFFICIENT_STOCK");
        unitCents = toCents(variant.price);
        variantId = variant.id;
      } else if (product.variants.length > 0) {
        throw new Error("VARIANT_REQUIRED");
      } else if (product.stockQuantity < item.quantity) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      const lineCents = unitCents * item.quantity;
      merchandiseCents += lineCents;
      lineItems.push({
        productId: product.id,
        variantId,
        name: product.name,
        quantity: item.quantity,
        unitPrice: Number((unitCents / 100).toFixed(2)),
        lineTotal: Number((lineCents / 100).toFixed(2)),
      });
    }

    let discountCents = 0;
    if (data.coupon.trim()) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: data.coupon.trim().toUpperCase() },
      });
      const now = new Date();
      if (
        coupon?.isActive &&
        (!coupon.startsAt || now >= coupon.startsAt) &&
        (!coupon.expiresAt || now <= coupon.expiresAt) &&
        merchandiseCents / 100 >= coupon.minOrderAmount
      ) {
        const subtotalDollars = merchandiseCents / 100;
        const rawDiscount =
          coupon.discountType === "percentage"
            ? (subtotalDollars * coupon.discount) / 100
            : coupon.discount;
        const capped =
          coupon.discountType === "percentage" && coupon.maxDiscount != null
            ? Math.min(rawDiscount, coupon.maxDiscount)
            : rawDiscount;
        discountCents = Math.min(toCents(capped), merchandiseCents);
      }
    }

    let deliveryFeeCents = 0;
    let baseShippingCents = 0;
    let deliveryFeeOnArrival = false;
    let deliveryFeeEstimateCents = 0;
    let serviceArea = { available: true, note: "Delivery area accepted" };

    if (data.deliveryType === "shipping") {
      if (data.deliveryCompanyId) {
        baseShippingCents = merchandiseCents >= 5000 ? 0 : 599;
        const company = await prisma.deliveryCompany.findFirst({
          where: {
            id: data.deliveryCompanyId,
            isActive: true,
            verificationStatus: "approved",
          },
          select: {
            id: true,
            name: true,
            county: true,
            city: true,
            standardFee: true,
            expressFee: true,
          },
        });
        if (!company) throw new Error("DELIVERY_COMPANY_INVALID");
        if (data.county && company.county && company.county.toLowerCase() !== data.county.toLowerCase()) {
          serviceArea = {
            available: false,
            note: `${company.name} currently serves ${company.county}. Choose another provider or delivery fee on arrival.`,
          };
        }
        deliveryFeeCents = toCents(
          data.deliverySpeed === "express" ? company.expressFee : company.standardFee
        );
      } else {
        // No provider means the fee is not prepaid. It is estimated here and
        // reconciled against the amount actually collected by the carrier.
        deliveryFeeOnArrival = true;
        deliveryFeeEstimateCents = 599;
        serviceArea = {
          available: true,
          note: "Delivery fee on arrival: an estimated $5.99 is collected by the carrier, not charged now.",
        };
      }
    }

    const shippingCents = data.deliveryType === "shipping" ? baseShippingCents + deliveryFeeCents : 0;
    const totalCents = Math.max(0, merchandiseCents - discountCents + shippingCents);

    let exchangeRate = null;
    let exchangeRateError = null;
    try {
      exchangeRate = await getUsdLrdRate();
    } catch (error) {
      exchangeRateError = error instanceof Error ? error.message : "Exchange rate unavailable";
    }

    const usdAmounts = {
      merchandise: Number((merchandiseCents / 100).toFixed(2)),
      discount: Number((discountCents / 100).toFixed(2)),
      deliveryFee: Number((deliveryFeeCents / 100).toFixed(2)),
      deliveryFeeEstimate: Number((deliveryFeeEstimateCents / 100).toFixed(2)),
      shipping: Number((shippingCents / 100).toFixed(2)),
      total: Number((totalCents / 100).toFixed(2)),
    };
    const lrdAmounts = exchangeRate
      ? Object.fromEntries(
          Object.entries(usdAmounts).map(([key, value]) => [key, usdToLrd(value, exchangeRate.rate)])
        )
      : null;
    const effectiveDisplayCurrency =
      data.displayCurrency === "LRD" && lrdAmounts ? "LRD" : "USD";
    const displayAmounts = effectiveDisplayCurrency === "LRD" ? lrdAmounts : usdAmounts;
    const displayLineItems = lineItems.map((item) => ({
      ...item,
      displayLineTotal:
        effectiveDisplayCurrency === "LRD" ? usdToLrd(item.lineTotal, exchangeRate.rate) : item.lineTotal,
    }));
    const rateNote = exchangeRate
      ? `${exchangeRate.rate} LRD per USD from ${exchangeRate.source}, fetched ${new Date(exchangeRate.fetchedAt).toLocaleString()}${exchangeRate.stale ? " (stale fallback)" : ""}.`
      : `LRD display unavailable: ${exchangeRateError}`;

    const methodsResponse = await getPaymentMethods();
    const methodsJson = await methodsResponse.json();
    const eligiblePayments = (methodsJson.data?.methods || []).map((method) => ({
      ...method,
      // Checkout is account-only, so every method requires a signed-in customer.
      requiresLogin: !customerId,
    }));

    const payload = {
      idempotencyKey: data.idempotencyKey,
      visitorKey,
      customerId,
      items: displayLineItems,
      deliveryType: data.deliveryType,
      pickupPointId: data.pickupPointId || null,
      deliveryCompanyId: data.deliveryCompanyId || null,
      deliverySpeed: data.deliveryType === "shipping" ? data.deliverySpeed : null,
      county: data.county,
      city: data.city,
      coupon: data.coupon.trim() || null,
      merchandise: usdAmounts.merchandise,
      discount: usdAmounts.discount,
      baseShipping: Number((baseShippingCents / 100).toFixed(2)),
      deliveryFee: usdAmounts.deliveryFee,
      deliveryFeeEstimate: usdAmounts.deliveryFeeEstimate,
      deliveryFeeOnArrival,
      shipping: usdAmounts.shipping,
      total: usdAmounts.total,
      currency: "USD",
      displayCurrency: effectiveDisplayCurrency,
      displayAmounts,
      exchangeRate: exchangeRate
        ? { ...exchangeRate, convertedAt: new Date().toISOString() }
        : { unavailable: true, error: exchangeRateError },
      rateNote,
      serviceArea,
      eligiblePayments,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    };

    await prisma.chatCheckoutIntent.create({
      data: {
        id: data.idempotencyKey,
        visitorKey,
        customerId,
        quotePayload: JSON.stringify(payload),
        expiresAt: new Date(payload.expiresAt),
      },
    });

    return jsonSuccess({
      ...payload,
      quoteToken: signCheckoutQuote(payload),
      reused: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "QUOTE_FAILED";
    const map = {
      PRODUCT_NOT_FOUND: "A product in your cart is no longer available",
      VARIANT_REQUIRED: "Choose a product option before checkout",
      VARIANT_NOT_FOUND: "That product option is no longer available",
      INSUFFICIENT_STOCK: "Stock changed. Review your cart and request a new quote.",
      DELIVERY_COMPANY_INVALID: "That delivery provider is not available",
      PICKUP_POINT_INVALID: "That pickup location is not available",
    };
    const status = message.includes("STOCK") || message.includes("NOT_FOUND") ? 409 : 400;
    return jsonError(map[message] || "Could not prepare your quote", [], status);
  }
}
