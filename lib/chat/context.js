import { prisma } from "@/lib/prisma";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";
import { SITE_NAME } from "@/lib/brand";
import { getInteractionInsights } from "@/lib/chat/interactions";
import { getPersonalizedProducts, getPersonalizedSellers } from "@/lib/chat/recommendations";

const APP_GUIDE = `
Market Junction is a multivendor marketplace (Liberia-focused) where customers can buy from multiple sellers in one place.

SHOPPING & DISCOVERY
- Home (/): featured banners, trending products, categories, sellers/stores, featured picks.
- All products (/products): browse/filter/sort products by price, rating, popularity/bestsellers, category, etc.
- Product details (/products/[slug]): photos, price, description, stock/availability, seller shop, category, reviews/ratings, and size/color/variant options when a product has variants. Add to cart from the product page.
- Categories (/category/[slug]): browse products in a category.
- Search (/search?q=): search products by name/keyword.
- Stores/Sellers (/stores and /shop/[slug]): browse seller shops and their catalogs.
- Compare (/compare): compare up to 4 products side by side.
- Wishlist: tap the heart on product cards to save items (saved in browser when logged out; account features available when logged in).
- Blog (/blog): marketplace news/updates.

CART, CHECKOUT & PAYMENTS
- Cart (/cart): review items, quantities, and totals before checkout.
- Checkout (/checkout): enter delivery/contact details, choose delivery/pickup option, apply coupon (if available), choose a payment method, and place the order. Guest checkout may be available; signing in makes order tracking in your account easier.
- Payment methods (when available): MTN Mobile Money, Orange Money, Card (Visa/Mastercard), Wallet balance, Bank transfer, Cash on delivery (COD). All payment methods on Market Junction run live in production — never describe any of them as test mode, sandbox, or simulated. Available options can depend on configuration/order.
- How mobile money/card payments work: select MTN/Orange/card at checkout or on the order payment page, enter the required payment phone number for mobile money, then confirm the secure payment prompt. Card payments are completed through the secure card payment form. Never enter or share payment PINs, OTPs, or verification codes in chat.
- Wallet (/dashboard/wallet, customers): view balance and transaction history. You can add money to your wallet using MTN Mobile Money, Orange Money, or card. Wallet funds can be used to pay at checkout or pay an unpaid order when you have enough balance.
- Order success / confirmation: after placing an order you’ll see an order confirmation; paid orders are marked paid when payment is confirmed.

ORDERS, DELIVERY & TRACKING
- Track order (/track-order): enter your order code and email used at checkout to see status.
- My orders (/dashboard/orders): logged-in customers can view orders, details, and pay unpaid orders (when available).
- Order details: show items, totals, payment status, delivery/status updates.
- Delivery/pickup: delivery options depend on seller/location/setup. Pickup points may be available; delivery companies/assignments are managed by the platform.
- Returns/refunds: if you have an issue, contact support with your order code. Refunds/returns are handled according to order/seller/platform policy and payment status.

ACCOUNTS & SECURITY
- Customer account: register/login (/login, /register), manage profile, addresses, orders, wallet, wishlist, notifications.
- Login/verification: accounts can use email or phone. Phone accounts may use OTP verification during signup/reset flows; after verification you sign in with your password. Never share OTPs/PINs in chat.
- Password reset: use forgot/reset password pages (/forgot-password, /reset-password).

SELLERS
- Become a seller (/seller/register): create a seller account, complete onboarding (/seller/onboarding), set up shop profile, and wait for admin approval where required.
- Seller dashboard (/seller/*): manage products, inventory, orders, shop settings, payouts/wallet, advertisements, and reviews (features depend on account status/permissions).
- Product uploads/listing may be locked until onboarding/admin approval is complete.

ADMINS / PLATFORM
- Admins manage sellers, customers, products, orders, payments, delivery, CMS pages, settings, and approvals from the admin dashboard.

SUPPORT & POLICIES
- Support email: support@marketjunction.store
- Privacy policy: /pages/privacy
- Terms and conditions: /pages/terms
`;

/**
 * @param {{
 *   visitorKey: string;
 *   customerId?: string | null;
 *   customerName?: string | null;
 *   customerEmail?: string | null;
 * }} params
 */
export async function buildChatContext({ visitorKey, customerId, customerName, customerEmail }) {
  const visible = catalogProductVisibilityWhere();

  const insights = await getInteractionInsights(visitorKey, customerId);

  const [productCount, sellerCount, categories, topProducts, recommendations, sellers, orders, stores, paymentMethods] =
    await Promise.all([
      prisma.product.count({ where: visible }),
      prisma.seller.count({ where: { isActive: true, isShopActive: true } }),
      prisma.category.findMany({
        where: { isActive: true },
        take: 20,
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { name: true, slug: true, _count: { select: { products: true } } },
      }),
      prisma.product.findMany({
        where: visible,
        orderBy: [{ totalSold: "desc" }, { createdAt: "desc" }],
        take: 10,
        select: {
          name: true,
          slug: true,
          price: true,
          comparePrice: true,
          type: true,
          stockQuantity: true,
          shortDescription: true,
          seller: { select: { shopName: true, shopSlug: true } },
          category: { select: { name: true, slug: true } },
        },
      }),
      insights.hasBrowsingHistory ? getPersonalizedProducts(insights, 6) : Promise.resolve([]),
      insights.hasBrowsingHistory ? getPersonalizedSellers(insights) : Promise.resolve([]),
      customerId
        ? prisma.order.findMany({
            where: { customerId },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              code: true,
              orderStatus: true,
              paymentStatus: true,
              total: true,
              createdAt: true,
              trackingId: true,
            },
          })
        : Promise.resolve([]),
      prisma.seller.findMany({
        where: { isActive: true, isShopActive: true },
        take: 12,
        orderBy: { createdAt: "desc" },
        select: { shopName: true, shopSlug: true, _count: { select: { products: true } } },
      }),
      prisma.paymentMethod.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
        select: { name: true, displayName: true, isSandbox: true },
      }).catch(() => []),
    ]);

  const catalogLines = topProducts.map(
    (p) =>
      `- ${p.name} ($${Number(p.price).toFixed(2)}${p.comparePrice ? `, was $${Number(p.comparePrice).toFixed(2)}` : ""}, /products/${p.slug})${p.category?.name ? ` [${p.category.name}]` : ""}${p.seller?.shopName ? ` by ${p.seller.shopName}` : ""}${p.type === "variable" ? " [has size/color options]" : ""}${p.stockQuantity > 0 ? ` (${p.stockQuantity} in stock)` : " (sold out)"}${p.shortDescription ? ` — ${String(p.shortDescription).slice(0, 80)}` : ""}`
  );

  const personalizedLines = recommendations.map(
    (p) => `- ${p.name} $${p.price.toFixed(2)} → /products/${p.slug}`
  );

  const sellerLines = sellers
    .filter((s) => s.shopSlug)
    .map((s) => `- ${s.shopName || s.shopSlug} → /shop/${s.shopSlug}`);

  const storeLines = stores
    .filter((s) => s.shopSlug)
    .map((s) => `- ${s.shopName || s.shopSlug} (/shop/${s.shopSlug})${s._count?.products ? ` — ${s._count.products} products` : ""}`);

  const orderLines = orders.map(
    (o) =>
      `- Order ${o.code}: ${o.orderStatus}, payment ${o.paymentStatus}, $${Number(o.total).toFixed(2)}, placed ${o.createdAt.toISOString().slice(0, 10)}${o.trackingId ? `, tracking ${o.trackingId}` : ""}`
  );

  const paymentLines = (paymentMethods || []).map(
    (m) => `- ${m.displayName || m.name} (live, production)`
  );

  const behaviorSummary = insights.hasBrowsingHistory
    ? `This visitor has browsed before (${insights.browsingEventCount} shopping actions). Recent interests: ${insights.eventBreakdown.view_product ?? 0} product views, ${insights.eventBreakdown.add_to_cart ?? 0} cart adds, ${insights.eventBreakdown.wishlist_add ?? 0} wishlist saves, ${insights.eventBreakdown.search ?? 0} searches.`
    : "New visitor with no product browsing history yet.";

  return {
    siteName: SITE_NAME,
    appGuide: APP_GUIDE,
    catalog: {
      productCount,
      sellerCount,
      categories: categories.map((c) => `${c.name} (/category/${c.slug})${c._count?.products ? ` [${c._count.products}]` : ""}`).join(", "),
      topProducts: catalogLines.join("\n"),
      stores: storeLines.join("\n"),
      paymentMethods: paymentLines.join("\n"),
    },
    user: {
      name: customerName,
      email: customerEmail,
      isLoggedIn: Boolean(customerId),
      hasBrowsingHistory: insights.hasBrowsingHistory,
      behaviorSummary,
      orders: orderLines.join("\n") || "No orders on account.",
      personalizedProducts: personalizedLines.join("\n") || "Use trending catalog.",
      personalizedSellers: sellerLines.join("\n"),
      recentSearches: insights.recentSearches.join(", ") || "none",
    },
    recommendations,
    sellers,
  };
}

/**
 * @param {Awaited<ReturnType<typeof buildChatContext>>} ctx
 */
export function contextToPrompt(ctx) {
  return `You are Market Junction Assistant for ${ctx.siteName}, a friendly e-commerce guide.

APP NAVIGATION:
${ctx.appGuide}

CATALOG (${ctx.catalog.productCount} products, ${ctx.catalog.sellerCount} sellers):
Categories: ${ctx.catalog.categories}
Bestsellers/details:
${ctx.catalog.topProducts}
Stores:
${ctx.catalog.stores || "No store list available."}
Payment methods configured (all live production):
${ctx.catalog.paymentMethods || "See checkout for available methods."}
Never tell shoppers any payment method is in test mode, sandbox, or simulated — Market Junction payments run live in production.

SHOPPER CONTEXT:
${ctx.user.isLoggedIn ? `Logged in as ${ctx.user.name || "customer"} (${ctx.user.email || ""}).` : "Guest (not logged in)."}
${ctx.user.behaviorSummary}
Their orders: ${ctx.user.orders}
Personalized picks for them:
${ctx.user.personalizedProducts}
Shops they may like:
${ctx.user.personalizedSellers}
Recent searches: ${ctx.user.recentSearches}

Rules: Be concise, helpful, accurate. Use real product/shop links from context. For order tracking, tell them to use /track-order with order code + email, or share their order list if logged in. Never invent products not in context.`;
}
