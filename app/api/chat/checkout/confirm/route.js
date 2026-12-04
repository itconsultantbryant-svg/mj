import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { verifyCheckoutQuote, signPaymentHandoff } from "@/lib/chat/checkout";
import { containsSensitiveCredential, CREDENTIAL_SAFETY_MESSAGE } from "@/lib/chat/security";
import { POST as checkoutPost } from "@/app/api/checkout/route";

export const dynamic = "force-dynamic";

const confirmSchema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  quoteToken: z.string().min(10),
  explicitApproval: z.literal(true),
  paymentMethod: z.enum([
    "stripe",
    "paypal",
    "cod",
    "bank",
    "wallet",
    "orange_money",
    "mtn_mobile_money",
    "winlib_card",
  ]),
  guestEmail: z.string().email().optional(),
  guestName: z.string().min(1).max(120).optional(),
  shippingAddress: z
    .object({
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      phone: z.string().min(1),
      address: z.string().min(1),
      city: z.string().min(1),
      state: z.string().optional(),
      country: z.string().min(1),
      zipCode: z.string().optional(),
      landmark: z.string().optional(),
      county: z.string().optional(),
    })
    .optional(),
});

/**
 * Confirm a backend-priced quote and create the order through the same
 * checkout path used by the storefront. The customer's explicit approval is
 * required here; PIN/OTP entry always happens in the provider's interface.
 */
export async function POST(request) {
  try {
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) return jsonError("Missing visitor key", [], 400);

    await resolveVisitor(visitorKey, null);

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", [], 400);
    }
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid confirmation", parsed.error.flatten().fieldErrors, 422);
    }
    const data = parsed.data;

    const credentialText = [
      data.guestName,
      data.guestEmail,
      data.shippingAddress?.firstName,
      data.shippingAddress?.lastName,
      data.shippingAddress?.address,
    ]
      .filter(Boolean)
      .join(" ");
    if (containsSensitiveCredential(credentialText)) {
      return jsonError(CREDENTIAL_SAFETY_MESSAGE, [], 422);
    }

    const intent = await prisma.chatCheckoutIntent.findUnique({
      where: { id: data.idempotencyKey },
    });
    if (!intent || intent.visitorKey !== visitorKey) {
      return jsonError("Quote not found for this session", [], 404);
    }

    if (intent.status === "completed" && intent.orderId && intent.orderCode) {
      return jsonSuccess({
        orderId: intent.orderId,
        code: intent.orderCode,
        replayed: true,
        note: "This approval was already processed — no second order was created.",
        paymentHandoffToken: signPaymentHandoff({
          orderId: intent.orderId,
          orderCode: intent.orderCode,
          visitorKey,
        }),
      });
    }
    if (intent.status !== "pending" || intent.expiresAt <= new Date()) {
      return jsonError("This quote is no longer valid. Request a fresh quote.", [], 410);
    }

    let quote;
    try {
      quote = JSON.parse(intent.quotePayload);
    } catch {
      return jsonError("Stored quote is invalid", [], 500);
    }
    if (!verifyCheckoutQuote(quote, data.quoteToken)) {
      return jsonError("Quote details changed. Request a fresh quote.", [], 409);
    }

    const eligible = (quote.eligiblePayments || []).find(
      (method) => method.id === data.paymentMethod && method.available !== false
    );
    if (!eligible) {
      return jsonError("That payment method is not available for this order", [], 422);
    }
    if (eligible.requiresLogin && !quote.customerId) {
      return jsonError("Sign in to use this payment method", [], 422);
    }
    if (!quote.serviceArea?.available && quote.deliveryCompanyId) {
      return jsonError(
        quote.serviceArea.note || "Choose another delivery provider for this destination.",
        [],
        422
      );
    }

    const checkoutBody = {
      paymentMethod: data.paymentMethod,
      shippingAddress: data.shippingAddress,
      guestEmail: data.guestEmail,
      guestName: data.guestName,
      items: quote.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId || null,
        quantity: item.quantity,
      })),
      coupon: quote.coupon,
      deliveryType: quote.deliveryType,
      pickupPointId: quote.pickupPointId,
      deliveryCompanyId: quote.deliveryCompanyId,
      deliverySpeed: quote.deliverySpeed || "standard",
      deliveryFeeOnArrival: Boolean(quote.deliveryFeeOnArrival),
    };

    const checkoutRequest = new Request("http://localhost/api/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: request.headers.get("cookie") || "",
        "X-Visitor-Key": visitorKey,
      },
      body: JSON.stringify(checkoutBody),
    });

    const checkoutResponse = await checkoutPost(checkoutRequest);
    const checkoutJson = await checkoutResponse.json();

    if (!checkoutResponse.ok || !checkoutJson.success) {
      await prisma.chatCheckoutIntent.update({
        where: { id: data.idempotencyKey },
        data: { status: "failed" },
      });
      return jsonError(
        typeof checkoutJson.error === "string" ? checkoutJson.error : "Order could not be placed",
        checkoutJson.details || [],
        checkoutResponse.status
      );
    }

    const order = checkoutJson.data;
    await prisma.chatCheckoutIntent.update({
      where: { id: data.idempotencyKey },
      data: {
        status: "completed",
        orderId: order.orderId,
        orderCode: order.code,
      },
    });

    const needsProvider = data.paymentMethod === "stripe" || data.paymentMethod === "paypal" ||
      data.paymentMethod === "winlib_card" ||
      data.paymentMethod === "orange_money" || data.paymentMethod === "mtn_mobile_money";

    return jsonSuccess({
      orderId: order.orderId,
      code: order.code,
      total: order.total,
      paymentMethod: data.paymentMethod,
      clientSecret: order.clientSecret || null,
      publishableKey: order.publishableKey || null,
      paymentProvider: data.paymentMethod === "winlib_card" ? "winlib" : null,
      winlibCard: order.winlibCard || null,
      approvalUrl: order.approvalUrl || null,
      mobileMoney: order.mobileMoney || null,
      invoiceUrl: quote.customerId ? `/dashboard/orders/${order.orderId}/invoice` : null,
      trackingUrl: `/track-order?code=${encodeURIComponent(order.code)}`,
      paymentHandoffToken: signPaymentHandoff({
        orderId: order.orderId,
        orderCode: order.code,
        visitorKey,
      }),
      replayed: false,
      note: needsProvider
        ? "Your order is created. Complete payment only in the secure provider window — never share a PIN or one-time code in chat."
        : "Your order is created. Keep your order code for delivery and support.",
    });
  } catch (error) {
    console.error("[chat/checkout/confirm]", error);
    return jsonError("Could not confirm checkout", [], 500);
  }
}
