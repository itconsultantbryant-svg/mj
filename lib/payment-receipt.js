/**
 * Build a customer-facing payment receipt from an order and its latest
 * payment transaction. Dates are serialized by NextResponse when returned
 * from an API route.
 */

const METHOD_LABELS = {
  mtn_mobile_money: "MTN Mobile Money",
  orange_money: "Orange Money",
  winlib_card: "Card (Visa / Mastercard)",
  stripe: "Card",
  paypal: "PayPal",
  wallet: "Wallet balance",
  bank: "Bank transfer",
  cod: "Cash on delivery",
};

const WINLIB_PROVIDER_LABELS = {
  mtn: "MTN Mobile Money",
  orange: "Orange Money",
  stripe: "Card (Stripe)",
};

const STATUS_LABELS = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

export function parsePaymentMeta(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function paymentMethodLabel(method) {
  return METHOD_LABELS[method] || method || "Payment";
}

export function paymentStatusLabel(status) {
  return STATUS_LABELS[status] || status || "Pending";
}

export function paymentProviderLabel(provider, method) {
  if (provider === "winlib") return "Winlib secure payments";
  if (provider === "wallet") return "Market Junction wallet";
  if (provider === "flutterwave") return "Flutterwave";
  if (provider === "paypal") return "PayPal";
  return paymentMethodLabel(method);
}

/**
 * @param {{ order: any; transaction?: any }} input
 */
export function buildPaymentReceipt({ order, transaction }) {
  if (!order) return null;

  const meta = parsePaymentMeta(transaction?.meta);
  const method = transaction?.method || order.paymentMethod || "";
  const winlibProvider = meta.winlibProvider || null;
  const isPaid = order.paymentStatus === "paid";

  return {
    receiptNumber: `RCPT-${order.code}`,
    orderId: order.id,
    orderCode: order.code,
    amount: Number(order.total || 0),
    currency: transaction?.currency || "USD",
    method,
    methodLabel: paymentMethodLabel(method),
    provider: meta.provider || null,
    providerLabel:
      meta.provider === "winlib" && winlibProvider
        ? `Winlib · ${WINLIB_PROVIDER_LABELS[winlibProvider] || paymentMethodLabel(method)}`
        : paymentProviderLabel(meta.provider, method),
    winlibProvider,
    reference: transaction?.reference || order.trackingId || null,
    transactionStatus: transaction?.status || null,
    paymentStatus: order.paymentStatus,
    paymentStatusLabel: paymentStatusLabel(order.paymentStatus),
    orderStatus: order.orderStatus,
    isPaid,
    createdAt: transaction?.createdAt || order.createdAt || null,
    paidAt: isPaid ? transaction?.createdAt || order.updatedAt || null : null,
  };
}
