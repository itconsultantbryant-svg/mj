import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { getInteractionInsights } from "@/lib/chat/interactions";
import { getPersonalizedProducts } from "@/lib/chat/recommendations";
import { chatCompletion } from "@/lib/ai-router";
import { VISITOR_COOKIE } from "@/lib/chat/visitor";
import { enrichmentInterests, refreshEnrichmentProfile } from "@/lib/enrichment";

export const dynamic = "force-dynamic";

/**
 * Personalized recommendations for the signed-in customer, built from
 * their real behavior: product views, browsing, orders, wishlist, and
 * payment history. The AI ranks candidates into a short "why for you"
 * explanation; without AI it falls back to behavior-ranked results.
 * (No external/social-media profiling: recommendations use only
 * first-party Market Junction activity.)
 */
export async function GET(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;
  const customerId = gate.session.user.id;
  const visitorKey =
    request.headers.get("x-visitor-key") ||
    request.cookies.get(VISITOR_COOKIE)?.value ||
    "";

  const [insights, orders, wishlist, customer] = await Promise.all([
    getInteractionInsights(visitorKey, customerId).catch(() => null),
    prisma.order.findMany({
      where: { customerId, paymentStatus: { in: ["paid", "refunded"] } },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        code: true,
        total: true,
        paymentMethod: true,
        shippingAddress: true,
        items: { select: { productId: true, name: true, quantity: true, price: true } },
      },
    }),
    prisma.wishlist.findMany({
      where: { customerId },
      take: 20,
      select: { productId: true },
    }),
    prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        name: true,
        email: true,
        enrichmentOptIn: true,
        enrichmentProfile: true,
        enrichmentUpdatedAt: true,
        socialHandle: true,
      },
    }),
  ]);

  const boughtProductIds = orders.flatMap((o) => o.items.map((i) => i.productId).filter(Boolean));
  const wishlistProductIds = wishlist.map((w) => w.productId);

  // Opt-in enrichment: refresh stale profiles, then blend interest tags.
  let interestTags = [];
  if (customer?.enrichmentOptIn) {
    const updatedAt = customer.enrichmentUpdatedAt ? new Date(customer.enrichmentUpdatedAt).getTime() : 0;
    const stale = !updatedAt || Date.now() - updatedAt > 30 * 24 * 60 * 60 * 1000;
    if (stale && customer.socialHandle) {
      await refreshEnrichmentProfile(customerId).catch(() => null);
      const fresh = await prisma.customer
        .findUnique({ where: { id: customerId }, select: { enrichmentProfile: true } })
        .catch(() => null);
      if (fresh) interestTags = enrichmentInterests(fresh);
    } else {
      interestTags = enrichmentInterests(customer);
    }
  }

  const candidates = await getPersonalizedProducts(
    insights || { topProductIds: [], topCategoryIds: [], topSellerIds: [], recentProductIds: [] },
    12
  ).catch(() => []);

  const purchased = candidates.filter((p) => boughtProductIds.includes(p.id));
  const fresh = candidates.filter((p) => !boughtProductIds.includes(p.id));
  let ordered = [...fresh, ...purchased].slice(0, 8);

  if (interestTags.length) {
    const extra = await prisma.product
      .findMany({
        where: {
          AND: [
            { isActive: true },
            {
              OR: interestTags.flatMap((tag) => [
                { name: { contains: tag, mode: "insensitive" } },
                { shortDescription: { contains: tag, mode: "insensitive" } },
                { category: { name: { contains: tag, mode: "insensitive" } } },
              ]),
            },
          ],
        },
        orderBy: { totalSold: "desc" },
        take: 6,
        select: {
          id: true,
          name: true,
          slug: true,
          price: true,
          comparePrice: true,
          thumbnail: true,
          type: true,
          stockQuantity: true,
          averageRating: true,
          totalReviews: true,
          totalSold: true,
          sellerId: true,
          seller: { select: { shopName: true, shopSlug: true } },
        },
      })
      .catch(() => []);
    if (extra.length) {
      const seen = new Set(ordered.map((p) => p.id));
      ordered = [...extra.filter((p) => !seen.has(p.id)), ...ordered].slice(0, 8);
    }
  }
  if (!ordered.length) return jsonSuccess({ products: [], aiSummary: null, basis: [] });

  const basis = [
    insights?.topCategoryIds?.length ? "categories you viewed" : null,
    orders.length ? `${orders.length} past order${orders.length === 1 ? "" : "s"}` : null,
    wishlistProductIds.length ? `${wishlistProductIds.length} wishlist item${wishlistProductIds.length === 1 ? "" : "s"}` : null,
    insights?.searches?.length ? "your recent searches" : null,
    interestTags.length ? `your consented interests (${interestTags.join(", ")})` : null,
  ].filter(Boolean);

  let aiSummary = null;
  const routed = await chatCompletion({
    messages: [
      {
        role: "system",
        content:
          "You are Market Junction's shopping assistant. In 1-2 warm sentences, explain why these picked products suit this shopper, based ONLY on the first-party signals provided (views, searches, orders, wishlist). Do not claim to know their social media or external accounts. Never ask for PINs or codes.",
      },
      {
        role: "user",
        content: JSON.stringify({
          shopper: customer?.name || "Market Junction customer",
          searches: insights?.searches?.slice(0, 6) || [],
          topCategories: insights?.topCategoryIds || [],
          pastOrders: orders.slice(0, 5).map((o) => ({
            items: o.items.map((i) => i.name),
            paymentMethod: o.paymentMethod,
          })),
          consentedInterests: interestTags,
          picks: ordered.map((p) => p.name),
        }),
      },
    ],
    temperature: 0.5,
    maxTokens: 160,
  }).catch(() => null);

  if (routed?.text) aiSummary = routed.text;

  return jsonSuccess({
    products: ordered,
    aiSummary,
    aiModel: routed?.model || null,
    basis,
  });
}
