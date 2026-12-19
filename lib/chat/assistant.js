import { prisma } from "@/lib/prisma";
import { chatCompletion } from "@/lib/ai-router";
import { buildChatContext, contextToPrompt } from "@/lib/chat/context";
import { formatOrderStatus } from "@/lib/order-labels";
import { getAssistantSettings } from "@/lib/chat/settings";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";

const SEARCH_STOP_WORDS = new Set([
  "find", "search", "show", "show me", "looking", "look", "want", "need", "please", "the", "a", "an",
  "for", "me", "my", "i", "we", "you", "do", "does", "have", "has", "any", "some", "with",
  "and", "or", "of", "in", "on", "to", "is", "are", "can", "could", "would", "product",
  "products", "item", "items", "buy", "price", "prices", "cost", "store", "stores", "shop", "shops",
  "market", "junction", "hello", "hi", "hey", "thanks", "thank", "recommend", "suggest",
  "list", "all", "top", "best", "bestseller", "bestsellers", "popular", "trending", "new",
  "cheap", "cheapest", "affordable", "under", "below", "less", "than", "over", "above", "between",
  "details", "detail", "about", "tell", "more", "information", "info", "spec", "specs", "what",
  "how", "much", "many", "available", "availability", "stock", "sell", "selling", "sold", "out",
]);

const PRODUCT_DETAIL_RE =
  /\b(details?|about|tell me|more info|specs?|describe|description|what is|what's|which|does .* have|is .* available|in stock)\b/i;

const DEFAULT_SUPPORT_EMAIL = "support@marketjunction.store";

const DETAIL_FILLER =
  /\b(details?|of|about|tell|me|more|information|info|specs?|describe|description|what|is|the|a|an|please|show|give|products?|items?|for|on|can|you|do|does|have|i|want|see|and|with|this|that|your|my|our|stock|available|availability|price|cost|worth)\b/g;

const PAYMENT_RE =
  /\b(pay|payment|payments|paying|paid|unpaid|mtn|orange|mobile money|momo|card|visa|mastercard|wallet|bank transfer|cod|cash on delivery)\b/i;

const WALLET_RE = /\b(wallet|top ?up|add money|add funds|top-up|balance|fund)\b/i;

const RETURN_RE = /\b(refund|refunds|return|returns|exchange|cancel|cancellation|money back|dispute)\b/i;

const DELIVERY_RE = /\b(delivery|deliver|shipping|ship|pickup|pick up|drop ?off|dispatch|courier|rider|tracking)\b/i;

const ACCOUNT_RE =
  /\b(account|accounts|login|log in|sign ?in|sign ?up|register|registration|otp|verification code|password|reset|profile|email|phone number)\b/i;

const SELLER_GUIDE_RE =
  /\b(sell|seller|selling|vendor|shop owner|open (?:a|my) shop|merchant|onboarding|approval|approved|product upload|upload products)\b/i;

const APP_GUIDE_RE =
  /\b(app|application|website|site|features?|how (?:does|it) work|how it works|what can you do|everything|overview|guide|help me understand|capabilities)\b/i;

function money(value) {
  const n = Number(value);
  return `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`;
}

function searchTerms(message) {
  const tokens = String(message || "").toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  return Array.from(new Set(tokens.filter((token) => !SEARCH_STOP_WORDS.has(token)))).slice(0, 8);
}

/** Parse simple price constraints like "under $50", "between 20 and 40", "over 100". */
function priceRange(message) {
  const m = String(message || "").toLowerCase().replace(/,/g, "");
  const between = m.match(/between\s*\$?(\d+(?:\.\d+)?)\s*(?:and|-|to)\s*\$?(\d+(?:\.\d+)?)/);
  if (between) return { gte: Number(between[1]), lte: Number(between[2]) };
  const max = m.match(/(?:under|below|less than|up to|max(?:imum)?|cheaper than)\s*\$?(\d+(?:\.\d+)?)/);
  if (max) return { lte: Number(max[1]) };
  const min = m.match(/(?:over|above|more than|min(?:imum)?|from)\s*\$?(\d+(?:\.\d+)?)/);
  if (min) return { gte: Number(min[1]) };
  return null;
}

function productWhereFor(message, terms, range) {
  /** @type {import("@prisma/client").Prisma.ProductWhereInput} */
  const where = {
    AND: [catalogProductVisibilityWhere()],
  };
  const and = where.AND;
  if (terms.length) {
    and.push({
      OR: terms.flatMap((term) => [
        { name: { contains: term, mode: "insensitive" } },
        { shortDescription: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { sku: { contains: term, mode: "insensitive" } },
        { category: { name: { contains: term, mode: "insensitive" } } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
        { seller: { shopName: { contains: term, mode: "insensitive" } } },
        { tags: { some: { name: { contains: term, mode: "insensitive" } } } },
      ]),
    });
  }
  if (range && (range.gte != null || range.lte != null)) {
    const price = {};
    if (range.gte != null) price.gte = range.gte;
    if (range.lte != null) price.lte = range.lte;
    and.push({ price });
  }
  return where;
}

const PRODUCT_SELECT = {
  id: true,
  name: true,
  slug: true,
  price: true,
  comparePrice: true,
  stockQuantity: true,
  type: true,
  shortDescription: true,
  averageRating: true,
  totalReviews: true,
  seller: { select: { shopName: true, shopSlug: true } },
  category: { select: { name: true, slug: true } },
  brand: { select: { name: true } },
};

/** Live catalog lookup so text questions can return real products immediately. */
async function findMatchingProducts(message, take = 6) {
  const terms = searchTerms(message);
  const range = priceRange(message);
  // A price bound (e.g. "under $50") should not become a text search term.
  const textTerms = range ? terms.filter((term) => !/^\d+(\.\d+)?$/.test(term)) : terms;
  if (!textTerms.length) return [];
  return prisma.product.findMany({
    where: productWhereFor(message, textTerms, range),
    orderBy: [{ totalSold: "desc" }, { averageRating: "desc" }],
    take,
    select: PRODUCT_SELECT,
  });
}

/**
 * For "details of X" questions, prefer the product whose name contains the
 * cleaned phrase. This avoids returning unrelated products that only share a
 * generic word (for example "phone" appearing in another description).
 */
async function findDetailProduct(message) {
  const phrase = String(message || "")
    .toLowerCase()
    .replace(/[?!.,:;"']/g, " ")
    .replace(DETAIL_FILLER, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (phrase.length < 3) return null;

  const exact = await prisma.product.findFirst({
    where: {
      AND: [catalogProductVisibilityWhere(), { name: { contains: phrase, mode: "insensitive" } }],
    },
    orderBy: [{ totalSold: "desc" }, { averageRating: "desc" }],
    select: PRODUCT_SELECT,
  });
  if (exact) return exact;

  // Fall back to requiring every meaningful word in the phrase to match.
  const terms = phrase.split(" ").filter((term) => term.length >= 3).slice(0, 5);
  if (!terms.length) return null;
  const allTerms = await prisma.product.findMany({
    where: {
      AND: [
        catalogProductVisibilityWhere(),
        ...terms.map((term) => ({
          OR: [
            { name: { contains: term, mode: "insensitive" } },
            { shortDescription: { contains: term, mode: "insensitive" } },
            { category: { name: { contains: term, mode: "insensitive" } } },
            { seller: { shopName: { contains: term, mode: "insensitive" } } },
          ],
        })),
      ],
    },
    orderBy: [{ totalSold: "desc" }, { averageRating: "desc" }],
    take: 3,
    select: PRODUCT_SELECT,
  });
  return allTerms[0] || null;
}

/** Match seller shops so questions like "show stores" or "shop X" work. */
async function findMatchingStores(message, take = 6, restrictToTerms = true) {
  const terms = searchTerms(message);
  if (restrictToTerms && !terms.length) return [];
  return prisma.seller.findMany({
    where: {
      isActive: true,
      isShopActive: true,
      shopSlug: { not: null },
      ...(terms.length
        ? {
            OR: terms.flatMap((term) => [
              { shopName: { contains: term, mode: "insensitive" } },
              { shopSlug: { contains: term, mode: "insensitive" } },
              { shopCity: { contains: term, mode: "insensitive" } },
              { shopDescription: { contains: term, mode: "insensitive" } },
            ]),
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      shopName: true,
      shopSlug: true,
      shopCity: true,
      shopDescription: true,
      _count: { select: { products: true } },
    },
  });
}

async function findMatchingCategories(message, take = 6) {
  const terms = searchTerms(message);
  if (!terms.length) return [];
  return prisma.category.findMany({
    where: {
      isActive: true,
      OR: terms.map((term) => ({ name: { contains: term, mode: "insensitive" } })),
    },
    orderBy: { sortOrder: "asc" },
    take,
    select: { name: true, slug: true, _count: { select: { products: true } } },
  });
}

function productLine(p) {
  const stock = p.stockQuantity > 0 ? `${p.stockQuantity} in stock` : "sold out";
  const rating = p.averageRating > 0 ? ` · ${Number(p.averageRating).toFixed(1)}★` : "";
  const category = p.category?.name ? ` · ${p.category.name}` : "";
  const seller = p.seller?.shopName ? ` · ${p.seller.shopName}` : "";
  return `• **${p.name}** — ${money(p.price)} (${stock})${rating}${category}${seller} → [/products/${p.slug}](/products/${p.slug})`;
}

function productDetail(p) {
  const seller = p.seller?.shopName
    ? `\n• Sold by: **${p.seller.shopName}**${p.seller.shopSlug ? ` → [/shop/${p.seller.shopSlug}](/shop/${p.seller.shopSlug})` : ""}`
    : "";
  const category = p.category?.name
    ? `\n• Category: ${p.category.name}${p.category.slug ? ` → [/category/${p.category.slug}](/category/${p.category.slug})` : ""}`
    : "";
  const brand = p.brand?.name ? `\n• Brand: ${p.brand.name}` : "";
  const compare = p.comparePrice && p.comparePrice > p.price ? ` (was ${money(p.comparePrice)})` : "";
  const rating =
    p.averageRating > 0
      ? `\n• Rating: ${Number(p.averageRating).toFixed(1)}★${p.totalReviews ? ` from ${p.totalReviews} review${p.totalReviews === 1 ? "" : "s"}` : ""}`
      : "";
  const stock = p.stockQuantity > 0 ? `\n• Availability: **${p.stockQuantity} in stock**` : "\n• Availability: **sold out**";
  const description = p.shortDescription ? `\n\n${p.shortDescription}` : "";
  const variants = p.type === "variable" ? "\n• This product has options (e.g. size/colour) you can choose on the product page." : "";
  const url = `/products/${p.slug}`;
  return `**${p.name}** — ${money(p.price)}${compare}\n\nOpen the product page: [${url}](${url})${description}\n\n• Product type: ${p.type === "variable" ? "Variable (has options)" : "Simple"}${category}${brand}${seller}${rating}${stock}${variants}`;
}

function shopLine(s) {
  const count = s._count?.products ? ` · ${s._count.products} product${s._count.products === 1 ? "" : "s"}` : "";
  const city = s.shopCity ? ` · ${s.shopCity}` : "";
  return `• **${s.shopName || s.shopSlug}**${city}${count} → [/shop/${s.shopSlug}](/shop/${s.shopSlug})`;
}

/**
 * @param {string} message
 */
function detectIntent(message) {
  const m = message.toLowerCase();
  if (/support|human|agent|escalate|complain|contact (?:us|support)|talk to (?:a|someone)/.test(m)) return "support";
  if (/payment failed|payment decline|declined payment|charge failed|pay did not go through|card was declined/.test(m)) return "failed_payment";
  if (
    /track|order status|status of (?:my|the) order|where is my (?:order|delivery)|find my order|my orders|order history|delivery status|my order (?:status|has|is|hasn'?t|not|was|update|arrived|late|missing|stuck|pending|delivered)|order (?:code|number)/.test(
      m,
    )
  )
    return "track_order";
  if (RETURN_RE.test(m)) return "returns";
  if (WALLET_RE.test(m)) return "wallet";
  if (PAYMENT_RE.test(m)) return "payment";
  if (SELLER_GUIDE_RE.test(m) && /\b(how|register|start|become|open|apply|onboard|approval|approved|upload|requirements?)\b/.test(m)) return "seller_guide";
  if (ACCOUNT_RE.test(m) && /\b(how|register|login|sign|account|otp|verification|password|reset|profile|create)\b/.test(m)) return "account";
  if (DELIVERY_RE.test(m)) return "delivery";
  if (/\b(recommend|suggest|for me|personalized|based on|picks?|similar)\b/.test(m)) return "recommend";
  if (/\b(categories|category|categories do you have)\b/.test(m)) return "categories";
  if (/\b(stores?|shops?|sellers?|vendors?)\b/.test(m)) return "sellers";
  if (/\b(how (do|to|can)|help me|guide|checkout|wishlist|compare|cart|coupon|review|image search|voice search|search by photo|pay an unpaid)\b/.test(m)) return "how_to";
  if (APP_GUIDE_RE.test(m)) return "app_guide";
  if (
    /\b(product|products|buy|price|stock|search|find|looking for|show me|do you (?:have|sell)|available|where can i (?:get|buy)|details?|about|specs?)\b/.test(m)
  )
    return "products";
  if (/hello|hi|hey|good (morning|afternoon|evening)|thanks|thank you/.test(m)) return "greeting";
  return "general";
}

/**
 * @param {Awaited<ReturnType<typeof buildChatContext>>} ctx
 * @param {string} intent
 * @param {string} message
 * @param {Awaited<ReturnType<typeof getAssistantSettings>>} settings
 * @param {Awaited<ReturnType<typeof findMatchingProducts>>} matches
 */
async function ruleBasedReply(ctx, intent, message, settings, matches = []) {
  const site = ctx.siteName;
  const hasBrowsingHistory = Boolean(ctx.user.hasBrowsingHistory);
  const supportEmail = settings.supportEmail || DEFAULT_SUPPORT_EMAIL;
  const m = message.toLowerCase();
  const detailRequested = PRODUCT_DETAIL_RE.test(m);

  if (intent === "failed_payment") {
    if (!settings.failedPaymentFollowup) {
      return "If a payment failed, check with your bank or payment provider and then try again. You can also ask to contact support.";
    }
    return `If a payment failed, first check the status with your bank or payment provider, then try again.\n\n• **Mobile money (MTN/Orange):** confirm the payment prompt on your phone and make sure the number has enough balance. If no prompt arrives, retry from checkout or the order page.\n• **Card:** check the card details, expiry, and that online payments are enabled, then retry.\n• **Wallet:** make sure your wallet balance covers the full order total — add money from [/dashboard/wallet](/dashboard/wallet) if needed.\n• If the order is still unpaid, open [/dashboard/orders](/dashboard/orders) and use **Complete payment**.\n\nNever re-enter a PIN or one-time code in chat — only on the secure provider page.\n\nStill stuck? Email **${supportEmail}** with your order code.`;
  }

  if (intent === "support") {
    if (!settings.escalationEnabled) {
      return "Live support escalation is currently disabled. I can still help with products, orders, payments, and store guidance here.";
    }
    const contacts = [`email **${supportEmail}**`];
    if (settings.supportUrl) contacts.push(`visit **${settings.supportUrl}**`);
    const contactText = `Reach the team by ${contacts.join(" or ")}.`;
    return `I can help you escalate this. ${contactText}\n\nInclude your order code if this is about an order. Never send payment PINs, OTPs, or verification codes to support or in this chat.`;
  }

  if (intent === "greeting") {
    const name = ctx.user.name ? ` ${ctx.user.name.split(" ")[0]}` : "";
    return `Hi${name}! I'm your ${site} shopping assistant. I can help you:\n• Find products and see prices, stock, options, sellers, categories, and stores\n• Explain checkout, payments, wallet top-ups, delivery, pickup, and order tracking\n• Explain accounts, signup/login/OTP, returns/refunds, and seller onboarding\n• Track an order when you send the order code and email\n\nWhat would you like help with?`;
  }

  if (intent === "track_order") {
    const codeMatch = message.match(/\b[A-Z0-9-]{6,}\b/);
    const emailMatch = message.match(/[\w.-]+@[\w.-]+\.\w+/);
    if (codeMatch && emailMatch) {
      return await lookupOrderInline(codeMatch[0], emailMatch[0]);
    }
    if (ctx.user.isLoggedIn && ctx.user.orders && !ctx.user.orders.includes("No orders")) {
      return `Here are your recent orders:\n${ctx.user.orders}\n\nOpen [/dashboard/orders](/dashboard/orders) for full details or [/track-order](/track-order) to track with an order code and email. Need a specific order? Send me the code (e.g. ORD-XXXX) and the email used at checkout.`;
    }
    return `To track an order, open [/track-order](/track-order) and enter the **order code** plus the **email used at checkout**. If you're logged in, open [/dashboard/orders](/dashboard/orders) to see your orders. You can also send me the order code and email here.`;
  }

  if (intent === "returns") {
    return `**Returns, refunds and cancellations**\n\n• If an order is still unpaid, you can cancel it from [/dashboard/orders](/dashboard/orders) (when cancellation is available).\n• If you received a wrong, damaged, or missing item, contact support with your **order code** and a short description. Refunds are reviewed against the order, seller, and payment status.\n• Refund timing depends on the payment method (wallet refunds are usually fastest; card/mobile money can take longer through the provider).\n• For paid orders, do not send items back before support confirms the return instructions.\n\nNeed help now? Email **${supportEmail}** with your order code. You can also review our [Terms and conditions](/pages/terms) and [Privacy policy](/pages/privacy).`;
  }

  if (intent === "wallet") {
    const walletLink = ctx.user.isLoggedIn ? "[/dashboard/wallet](/dashboard/wallet)" : "[/dashboard/wallet](/dashboard/wallet) (sign in first)";
    return `**Wallet**\n\n• Open your wallet here: ${walletLink}.\n• **Add money** using **MTN Mobile Money**, **Orange Money**, or **Card**. Enter the amount, choose a method, then confirm the secure prompt/form. Top-ups are credited after the provider confirms.\n• **Use your wallet** at checkout or when paying an unpaid order. If the balance is lower than the order total, checkout shows an **Insufficient wallet balance** message — add money and try again.\n• Your wallet page shows your balance and transaction history.\n\nNever share your wallet PIN, payment PIN, OTP, or verification code in chat.`;
  }

  if (intent === "payment") {
    const methods = ctx.catalog.paymentMethods
      ? `\n\nCurrently configured methods: ${ctx.catalog.paymentMethods.replace(/\n/g, " ").replace(/- /g, "")}`
      : "";
    const unpaidLead = /\bunpaid\b/.test(m)
      ? `**Pay an unpaid order:** open [/dashboard/orders](/dashboard/orders), select the order, and choose **Complete payment**. You can pay with wallet, MTN Mobile Money, Orange Money, or card (depending on availability).\n\n`
      : "";
    return `${unpaidLead}**Payments at ${site}**\n\nAt checkout you may see:\n• **MTN Mobile Money** — enter the MTN number, then approve the prompt on your phone.\n• **Orange Money** — enter the Orange number, then approve the prompt on your phone.\n• **Card (Visa/Mastercard)** — complete the secure card form.\n• **Wallet** — pay from your wallet balance; add money first if needed.\n• **Bank transfer** — follow the displayed bank instructions.\n• **Cash on delivery (COD)** — pay when the order is delivered, when available.\n\n**How to pay:** add items to cart → [/checkout](/checkout) → enter delivery details → choose a method → place the order. If an order is already placed but unpaid, open [/dashboard/orders](/dashboard/orders) and choose **Complete payment** (or pay from the order details page).\n\nNever enter or share payment PINs, OTPs, or verification codes in chat — only on the secure provider page.${methods}`;
  }

  if (intent === "delivery") {
    return `**Delivery and pickup**\n\n• Options depend on the seller, your location, and the items. At checkout, choose **delivery** or an available **pickup point**.\n• Enter a complete address and a reachable phone number so the delivery team can contact you.\n• Delivery fees (when applicable) are shown before you place the order.\n• Track progress from [/track-order](/track-order) with your order code and email, or [/dashboard/orders](/dashboard/orders) when logged in.\n• Delivery partners/riders are assigned by the platform; you can see status updates on the order.\n\nIf a delivery is late or the address needs changing, contact support with your order code.`;
  }

  if (intent === "account") {
    return `**Accounts, login and verification**\n\n• **Create an account:** [/register](/register) with email or phone. Phone signups may require an **OTP** sent by SMS; enter it to verify, then set/sign in with your password.\n• **Sign in:** [/login](/login). Use the same email/phone and password you registered with.\n• **Forgot password:** [/forgot-password](/forgot-password) → follow the reset link/code → set a new password at [/reset-password](/reset-password).\n• **Your dashboard:** [/dashboard](/dashboard) shows orders, addresses, wishlist, notifications, reviews, and wallet.\n• Sellers sign in at [/seller/login](/seller/login); admins at [/admin/login](/admin/login).\n\nNever share OTPs, verification codes, or passwords in chat.`;
  }

  if (intent === "seller_guide") {
    return `**Selling on ${site}**\n\n1. Create a seller account at [/seller/register](/seller/register) (email/phone + password, with OTP verification where required).\n2. Complete onboarding at [/seller/onboarding](/seller/onboarding): shop details, business/contact information, and required documents/policies.\n3. Wait for admin review/approval. **Product uploads and listing tools stay locked until onboarding is submitted and the shop is approved.**\n4. After approval, use the seller dashboard to manage products, inventory, orders, shop settings, payouts/wallet, reviews, and advertisements.\n5. Sign in anytime at [/seller/login](/seller/login).\n\nQuestions about requirements or a pending application? Contact support with your seller email/shop name.`;
  }

  if (intent === "app_guide") {
    const guide = ctx.appGuide.trim().replace(/^- /gm, "• ");
    return `**How ${site} works**\n\n${guide}\n\n**Quick start:** browse [/products](/products) or a category → open a product for details/options → add to cart → checkout with delivery/pickup and a payment method → track the order. Logged-in customers can manage orders, wallet, addresses, wishlist, and reviews from [/dashboard](/dashboard).\n\nAsk me about any item by name, category, store, price range, or feature — I search the live catalog.`;
  }

  if (intent === "categories") {
    return `**Catalog categories** (${ctx.catalog.productCount} products across ${ctx.catalog.sellerCount} sellers):\n\n${ctx.catalog.categories || "No categories configured yet."}\n\nOpen a category link to browse it, or tell me a product name/keyword and I'll search the live catalog.`;
  }

  if (intent === "sellers") {
    const found = await findMatchingStores(message);
    const list = (found.length ? found : ctx.sellers.length ? ctx.sellers : []).filter((s) => s.shopSlug);
    const lines = list.map((s) => shopLine({ ...s, shopCity: s.shopCity, _count: s._count })).join("\n");
    return `We have **${ctx.catalog.sellerCount}** active seller shops.${found.length ? " Matching stores:" : ""}\n\n${lines || ctx.catalog.stores || "Visit [/stores](/stores) to browse all stores."}\n\nOpen a shop to see its catalog. Want to open your own shop? Go to [/seller/register](/seller/register).`;
  }

  if (intent === "how_to") {
    if (WALLET_RE.test(m)) {
      return await ruleBasedReply(ctx, "wallet", message, settings, matches);
    }
    if (RETURN_RE.test(m)) {
      return await ruleBasedReply(ctx, "returns", message, settings, matches);
    }
    if (m.includes("pay") || PAYMENT_RE.test(m)) {
      return await ruleBasedReply(ctx, "payment", message, settings, matches);
    }
    if (m.includes("checkout")) {
      return `**How to checkout**\n\n1. Add items from product pages to your cart.\n2. Open [/cart](/cart) and review quantities/totals.\n3. Continue to [/checkout](/checkout). Sign in for faster checkout or continue as a guest where available.\n4. Enter delivery/contact details and choose **delivery** or an available **pickup point**.\n5. Apply a coupon if you have one, choose a payment method (MTN, Orange, card, wallet, bank, or COD when available), and place the order.\n6. Complete the secure payment step if required, then track the order at [/track-order](/track-order).\n\nIf the order is placed but unpaid, open [/dashboard/orders](/dashboard/orders) and choose **Complete payment**.`;
    }
    if (m.includes("wishlist")) {
      return `**Wishlist:** tap the heart on any product card to save it. Saved items stay in your browser when logged out; sign in at [/login](/login) to use your account features. Open [/dashboard/wishlist](/dashboard/wishlist) when logged in.`;
    }
    if (m.includes("compare")) {
      return `**Compare:** use the compare toggle on product cards (up to 4 items), then open [/compare](/compare) to see specs and prices side by side.`;
    }
    if (m.includes("coupon") || m.includes("discount")) {
      return `**Coupons:** apply a coupon code in the cart/checkout summary before placing the order. If a code is invalid or expired, the page will show why. Coupons may have minimum spend or product/category limits.`;
    }
    if (m.includes("review") || m.includes("rating")) {
      return `**Reviews:** open a product page to read reviews. If you bought the item and are signed in, you can submit a rating/review from the product or [/dashboard/reviews](/dashboard/reviews) (availability may depend on order status).`;
    }
    if (m.includes("cancel")) {
      return `**Cancel an order:** open [/dashboard/orders](/dashboard/orders), select the order, and use the cancel option when it is still available (usually before fulfilment/delivery). If cancellation is no longer available, contact support with your order code.`;
    }
    if (m.includes("track")) {
      return `**Track an order:** open [/track-order](/track-order) and enter your order code + the email used at checkout. Logged-in customers can also open [/dashboard/orders](/dashboard/orders). Send me the code and email here if you want me to look it up.`;
    }
    if (m.includes("search") || m.includes("photo") || m.includes("image") || m.includes("voice")) {
      return `**Search options:** use the search bar at [/search](/search), or ask me in plain language ("find black sneakers under $50"). The assistant also supports **image search** (upload a photo) and **voice input** where your browser allows it. I’ll match the live catalog and show product links, prices, and stock.`;
    }
    if (m.includes("order") || m.includes("unpaid")) {
      return `**Orders:** view all orders at [/dashboard/orders](/dashboard/orders) when signed in. Open an order for details, status updates, and **Complete payment** if it is unpaid. To track without signing in, use [/track-order](/track-order) with your order code and email.`;
    }
    return `**Quick guide**\n• Browse [/products](/products), a category, or a store.\n• Open a product for photos, price, stock, options, seller, and reviews.\n• Add to cart → [/cart](/cart) → [/checkout](/checkout).\n• Track orders at [/track-order](/track-order) or [/dashboard/orders](/dashboard/orders).\n• Manage wallet, addresses, wishlist, and reviews from [/dashboard](/dashboard).\n\nAsk me anything specific — products, payments, wallet, delivery, returns, accounts, or selling.`;
  }

  if (intent === "products") {
    const wantsCount = /\bhow many\b/.test(m);
    if (wantsCount) {
      return `There are currently **${ctx.catalog.productCount} products** from **${ctx.catalog.sellerCount} active sellers**, across categories: ${ctx.catalog.categories}. Browse everything at [/products](/products).`;
    }

    if (detailRequested) {
      const detail = (await findDetailProduct(message)) || (matches.length ? matches[0] : null);
      if (detail) return productDetail(detail);
    }

    if (matches.length) {
      const wantsAll = /\b(all|list|everything|catalog)\b/.test(m);
      const lines = matches.slice(0, wantsAll ? 10 : 6).map(productLine).join("\n");
      const more = wantsAll
        ? `\n\nSee all products at [/products](/products).`
        : `\n\nOpen a product for full details (photos, options, stock, seller, reviews). Want more? Search [/search](/search) or browse [/products](/products).`;
      return `I found ${matches.length} live catalog match${matches.length === 1 ? "" : "es"}:\n\n${lines}${more}`;
    }

    const categoryMatches = await findMatchingCategories(message);
    if (categoryMatches.length) {
      const lines = categoryMatches
        .map(
          (c) =>
            `• **${c.name}**${c._count?.products ? ` — ${c._count.products} products` : ""} → [/category/${c.slug}](/category/${c.slug})`,
        )
        .join("\n");
      return `I found these matching categories:\n\n${lines}\n\nOpen a category to browse it, or tell me a specific product name and I'll search for it.`;
    }

    const range = priceRange(message);
    const terms = searchTerms(message).filter((term) => !/^\d+(\.\d+)?$/.test(term));
    if (terms.length) {
      const budget =
        range?.lte != null
          ? ` under ${money(range.lte)}`
          : range?.gte != null
            ? ` over ${money(range.gte)}`
            : "";
      const popular = ctx.catalog.topProducts.split("\n").slice(0, 4).join("\n");
      return `I couldn't find a live product matching **${terms.join(" ")}**${budget}. Try a different keyword${budget ? ", widen your budget" : ""}, or browse [/products](/products).\n\nPopular right now:\n${popular || "Visit [/products](/products) to see the catalog."}`;
    }

    return `Our catalog has **${ctx.catalog.productCount}** products from **${ctx.catalog.sellerCount}** sellers.\n\n**Categories:** ${ctx.catalog.categories}\n\n**Popular products:**\n${ctx.catalog.topProducts || "Browse the catalog to see products."}\n\nTell me a product name, category, colour, store, or budget and I'll search the live catalog. Browse everything at [/products](/products).`;
  }

  if (intent === "recommend") {
    if (!hasBrowsingHistory) {
      return `I'd love to recommend the right products, but I don't have browsing history for you yet. Open a few products, search for something you like, or add an item to your cart — then ask me again and I'll suggest similar items.\n\nMeanwhile, here are popular picks:\n\n${ctx.catalog.topProducts.split("\n").slice(0, 5).join("\n") || "Browse [/products](/products)."}`;
    }
    const lines = ctx.recommendations.length
      ? ctx.recommendations
          .map((p) => `• **${p.name}** — ${money(p.price)} → [/products/${p.slug}](/products/${p.slug})`)
          .join("\n")
      : ctx.catalog.topProducts
          .split("\n")
          .slice(0, 5)
          .map((l) => l.replace("- ", "• "))
          .join("\n");
    return `Based on products you've viewed, saved, or added to cart:\n\n${lines}\n\nBrowse more at [/products](/products) or tell me a category you like.`;
  }

  if (matches.length) {
    return `I found ${matches.length} live catalog match${matches.length === 1 ? "" : "es"} for you:\n\n${matches
      .map(productLine)
      .join("\n")}\n\nOpen a product for full details (photos, options, stock, seller, reviews). Ask me for a different colour, size, or budget and I'll keep searching.`;
  }

  return `I'm here to help with ${site} — products, checkout, payments, wallet, delivery, orders, returns, accounts, and selling. Try:\n• "Find wireless headphones under $50"\n• "Show me all products"\n• "How do I add money to my wallet?"\n• "How do I track my order?"\n• "What stores are available?"\n• "How does this app work?"`;
}

/**
 * @param {string} code
 * @param {string} email
 */
async function lookupOrderInline(code, email) {
  const order = await prisma.order.findFirst({
    where: {
      code: code.toUpperCase(),
      OR: [{ guestEmail: email.toLowerCase() }, { customer: { email: email.toLowerCase() } }],
    },
    include: {
      statusHistory: { orderBy: { createdAt: "desc" }, take: 5 },
      items: { select: { name: true, quantity: true, deliveryStatus: true } },
    },
  });
  if (!order) {
    return `I couldn't find order **${code.toUpperCase()}** for that email. Double-check the code and email from your confirmation, or use [/track-order](/track-order).`;
  }
  const items = order.items.map((i) => `${i.name} ×${i.quantity} (${i.deliveryStatus})`).join(", ");
  const history = order.statusHistory.map((h) => h.status).join(" → ");
  return `**Order ${order.code}**\n• Status: **${formatOrderStatus(order.orderStatus)}**\n• Payment: ${order.paymentStatus}\n• Total: ${money(order.total)}\n• Items: ${items}\n• Updates: ${history || "pending"}\n${order.trackingId ? `• Tracking ID: ${order.trackingId}` : ""}`;
}

/**
 * @param {{
 *   message: string;
 *   visitorKey: string;
 *   customerId?: string | null;
 *   customerName?: string | null;
 *   customerEmail?: string | null;
 *   history?: { role: string; content: string }[];
 * }} params
 */
export async function generateAssistantReply(params) {
  const settings = await getAssistantSettings();
  const ctx = await buildChatContext({
    visitorKey: params.visitorKey,
    customerId: params.customerId,
    customerName: params.customerName,
    customerEmail: params.customerEmail,
  });

  const intent = detectIntent(params.message);
  const matches =
    intent === "products" || intent === "general" || intent === "recommend" || intent === "how_to"
      ? await findMatchingProducts(params.message)
      : [];
  const openaiKey = process.env.OPENAI_API_KEY;
  const returning = Boolean(ctx.user.hasBrowsingHistory);

  {
    const supportLine = settings.escalationEnabled
      ? `Escalation: ${settings.supportEmail ? `email ${settings.supportEmail}` : ""}${settings.supportUrl ? ` or ${settings.supportUrl}` : ""}.`
      : "Escalation is disabled.";
    const system = `${contextToPrompt(ctx)}\n\nLive catalog matches for this message:\n${
      matches.length
        ? matches
            .map(
              (p) =>
                `- ${p.name} ${money(p.price)} /products/${p.slug}${p.stockQuantity > 0 ? ` (${p.stockQuantity} in stock)` : " (sold out)"}${p.seller?.shopName ? ` by ${p.seller.shopName}` : ""}`,
            )
            .join("\n")
        : "none"
    }\n\nAssistant rules: never ask for or repeat payment PINs, OTPs, or verification codes. Do not suggest products to a new visitor with no browsing history unless they explicitly ask you to search. Use only real catalog links. All Market Junction payment methods are LIVE production services working in real time — if asked whether payments are test mode, sandbox, or simulated, answer confidently that everything runs live in production; never hedge with "I don't have information". ${supportLine}`;
    const messages = [
      { role: "system", content: system },
      ...(params.history ?? []).slice(-8).map((h) => ({
        role: h.role === "assistant" ? "assistant" : "user",
        content: h.content,
      })),
      { role: "user", content: params.message },
    ];

    // Primary: OpenRouter with automatic model rotation on limits/errors.
    const routed = await chatCompletion({ messages, temperature: 0.4, maxTokens: 700 }).catch(
      () => null,
    );
    if (routed?.text) {
      return {
        content: routed.text,
        recommendations: returning ? ctx.recommendations : [],
        matches,
        returning,
        intent,
        source: `openrouter:${routed.model}`,
      };
    }

    if (openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            messages,
            temperature: 0.4,
            max_tokens: 700,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) {
            return {
              content: text,
              recommendations: returning ? ctx.recommendations : [],
              matches,
              returning,
              intent,
              source: "openai",
            };
          }
        }
      } catch (e) {
        console.error("[chat] OpenAI error", e);
      }
    }
  }

  return {
    content: await ruleBasedReply(ctx, intent, params.message, settings, matches),
    recommendations: returning ? ctx.recommendations : [],
    matches,
    returning,
    intent,
    source: "rules",
  };
}
