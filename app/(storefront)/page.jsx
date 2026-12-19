import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { parseStringArray } from "@/lib/json";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";
import { HomePageView } from "@/components/storefront/home-page-view";
import { SITE_DESCRIPTION, CAMPAIGN_BANNERS } from "@/lib/brand";
import { getActiveStoreAdvertisements } from "@/lib/store-ads";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return {
    title: "Home",
    description: SITE_DESCRIPTION,
  };
}

/** @param {import("@prisma/client").Product & { images: unknown; seller?: unknown }} p */
function mapProductForHome(p) {
  return {
    ...p,
    images: parseStringArray(p.images),
  };
}

export default async function HomePage() {
  const visible = catalogProductVisibilityWhere();
  const session = await auth();
  const isLoggedIn = session?.user?.role === "customer";
  const now = new Date();

  const [banners, sponsoredAds, featured, trending, newArrivals, categories, brands, sellers, flashDeal, liveReviews, discounted] =
    await Promise.all([
    prisma.banner.findMany({
      where: { isActive: true, position: "homepage" },
      orderBy: { sortOrder: "asc" },
      take: 3,
    }),
    getActiveStoreAdvertisements(),
    prisma.product.findMany({
      where: { ...visible, isFeatured: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        seller: { select: { shopName: true, shopSlug: true } },
      },
    }),
    prisma.product.findMany({
      where: visible,
      orderBy: { totalSold: "desc" },
      take: 12,
      include: {
        seller: { select: { shopName: true, shopSlug: true } },
      },
    }),
    prisma.product.findMany({
      where: visible,
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        seller: { select: { shopName: true, shopSlug: true } },
      },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      take: 12,
      include: {
        _count: { select: { products: true } },
      },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 14,
    }),
    prisma.seller.findMany({
      where: {
        isActive: true,
        isShopActive: true,
        verificationStatus: "approved",
        shopSlug: { not: null },
      },
      orderBy: { totalOrders: "desc" },
      take: 16,
      select: {
        id: true,
        shopName: true,
        shopSlug: true,
        shopLogo: true,
        shopBanner: true,
        _count: { select: { products: true } },
      },
    }),
    prisma.flashDeal.findFirst({
      where: { isActive: true, startsAt: { lte: now }, endsAt: { gte: now } },
      orderBy: { endsAt: "asc" },
      include: {
        items: {
          include: {
            product: {
              include: {
                seller: { select: { shopName: true, shopSlug: true } },
              },
            },
          },
        },
      },
    }),
    prisma.review.findMany({
      where: { isApproved: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        customer: { select: { name: true } },
        product: { select: { name: true, slug: true } },
      },
    }),
    prisma.product.findMany({
      where: { ...visible, comparePrice: { gt: 0 } },
      take: 24,
      include: {
        seller: { select: { shopName: true, shopSlug: true } },
      },
    }),
  ]);

  const heroBanners = (banners.length ? banners : CAMPAIGN_BANNERS).map((b) => ({
    id: b.id,
    title: b.title,
    image: b.image,
    link: b.link ?? null,
  }));

  const sellerRows = sellers.map((s) => ({
    id: s.id,
    shopName: s.shopName,
    shopSlug: s.shopSlug,
    shopLogo: s.shopLogo,
    shopBanner: s.shopBanner,
    productCount: s._count.products,
  }));

  const sponsored = sponsoredAds.map((a) => ({
    id: a.id,
    title: a.title,
    image: a.image,
    link: a.link || (a.seller?.shopSlug ? `/shop/${a.seller.shopSlug}` : "/products"),
    shopName: a.seller?.shopName,
    placement: a.placement,
  }));

  const dealItem = flashDeal?.items?.find(
    (item) =>
      item.product &&
      item.product.isActive !== false &&
      (item.product.type === "variable" || item.product.stockQuantity > 0)
  );

  let deal = null;

  if (flashDeal && dealItem) {
    deal = {
      id: flashDeal.id,
      title: flashDeal.title,
      endsAt: flashDeal.endsAt.toISOString(),
      discount: dealItem.discount,
      discountType: dealItem.discountType,
      product: mapProductForHome(dealItem.product),
    };
  } else {
    const fallback =
      trending.find((p) => p.comparePrice && p.comparePrice > p.price) || trending[0] || null;
    if (fallback) {
      const percent =
        fallback.comparePrice && fallback.comparePrice > fallback.price
          ? Math.round((1 - fallback.price / fallback.comparePrice) * 100)
          : 0;
      deal = {
        id: `featured-${fallback.id}`,
        title: "Flash Deal",
        endsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        discount: percent,
        discountType: "percentage",
        product: mapProductForHome(fallback),
      };
    }
  }

  const discountedMapped = discounted
    .map(mapProductForHome)
    .filter((p) => p.comparePrice && p.comparePrice > p.price)
    .sort((a, b) => (b.comparePrice - b.price) - (a.comparePrice - a.price));

  return (
    <HomePageView
      heroBanners={heroBanners}
      sponsoredAds={sponsored}
      categories={categories}
      featuredProducts={featured.map(mapProductForHome)}
      trendingProducts={trending.map(mapProductForHome)}
      newArrivals={newArrivals.map(mapProductForHome)}
      brands={brands}
      sellers={sellerRows}
      deal={deal}
      dealOfDay={discountedMapped[0] || null}
      discountedProducts={discountedMapped.slice(0, 10)}
      reviews={liveReviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        body: r.body,
        customerName: r.customer?.name || "Market Junction customer",
        productName: r.product?.name || null,
        productSlug: r.product?.slug || null,
      }))}
      isLoggedIn={isLoggedIn}
      viewerName={isLoggedIn ? session?.user?.name || "" : null}
    />
  );
}
