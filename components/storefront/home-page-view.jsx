import { ProductCard } from "@/components/storefront/product-card";
import { FeaturedProductCard } from "@/components/storefront/featured-product-card";
import { ProductRail } from "@/components/storefront/product-rail";
import { CategoryStrip } from "@/components/storefront/category-strip";
import { MarketHero } from "@/components/storefront/market-hero";
import { FlashDeal } from "@/components/storefront/flash-deal";
import { CategoryTiles } from "@/components/storefront/category-tiles";
import { BrandMarquee } from "@/components/storefront/brand-marquee";
import { PromoDuo } from "@/components/storefront/promo-duo";
import { SellerCta } from "@/components/storefront/seller-cta";
import { Testimonials } from "@/components/storefront/testimonials";
import { NewsletterBand } from "@/components/storefront/newsletter-band";
import { RecentlyViewedRail } from "@/components/storefront/recently-viewed-rail";
import { LivePicksRail } from "@/components/storefront/live-picks-rail";

/**
 * @param {{
 *   heroBanners: { id: string; title: string; image: string; link: string | null }[];
 *   categories: { id: string; name: string; slug: string; image: string | null; _count?: { products?: number } }[];
 *   featuredProducts: Record<string, unknown>[];
 *   trendingProducts: Record<string, unknown>[];
 *   newArrivals: Record<string, unknown>[];
 *   brands: { id: string; name: string; slug: string; logo: string | null }[];
 *   sellers: { id: string; shopName: string | null; shopSlug: string; shopLogo: string | null; shopBanner: string | null; productCount: number }[];
 *   sponsoredAds?: { id: string; title: string; image: string | null; link: string; shopName?: string | null; placement: string }[];
 *   deal?: { id: string; title?: string | null; endsAt: string; discount?: number | null; discountType?: string | null; product: Record<string, any> } | null;
 *   reviews?: { id: string; rating: number; title?: string | null; body?: string | null; customerName: string; productName?: string | null; productSlug?: string | null }[];
 *   isLoggedIn?: boolean;
 *   viewerName?: string | null;
 * }} props
 */
export function HomePageView({
  heroBanners,
  categories,
  featuredProducts,
  trendingProducts,
  newArrivals,
  brands,
  sellers,
  deal = null,
  reviews = [],
  isLoggedIn = false,
  viewerName = null,
}) {
  const firstName = (viewerName || "").trim().split(/\s+/)[0] || null;
  const heroImage = heroBanners[0]?.image || null;

  const featured = (featuredProducts.length ? featuredProducts : newArrivals).slice(0, 8);
  const bestSellers = (trendingProducts.length ? trendingProducts : newArrivals).slice(0, 10);

  return (
    <div className="bg-market-surface text-market-ink">
      <CategoryStrip categories={categories} />
      <MarketHero heroImage={heroImage} isLoggedIn={isLoggedIn} firstName={firstName} />
      <FlashDeal deal={deal} />
      <CategoryTiles categories={categories} />

      {featured.length ? (
        <ProductRail
          eyebrow="Hand-picked for you"
          title="Featured Products"
          subtitle="Premium finds from trusted sellers, refreshed regularly."
          href="/products?sort=rating"
          actionLabel="View all"
          autoScroll
          fadeClassName="from-white"
          itemClassName="w-[286px] sm:w-[320px]"
          className="border-y border-market-line bg-white"
        >
          {featured.map((product) => (
            <FeaturedProductCard key={product.id} product={product} />
          ))}
        </ProductRail>
      ) : null}

      <BrandMarquee brands={brands} />
      <PromoDuo />

      {bestSellers.length ? (
        <ProductRail
          eyebrow="Most loved"
          title="Best Sellers"
          subtitle="Top-rated products shoppers keep coming back for."
          href="/products?sort=sold"
          actionLabel="Shop best sellers"
          autoScroll
          autoScrollInterval={5600}
          itemClassName="w-[160px] sm:w-[184px] lg:w-[calc((100%-5rem)/5)]"
          className="border-y border-market-line bg-white"
          fadeClassName="from-white"
        >
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ProductRail>
      ) : null}

      <SellerCta />

      {isLoggedIn ? (
        <>
          <LivePicksRail viewerName={viewerName} initialProducts={newArrivals} />
          <section className="border-t border-market-line bg-white py-8 md:py-10">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <RecentlyViewedRail title="Recently viewed" />
            </div>
          </section>
        </>
      ) : (
        <>
          <Testimonials reviews={reviews} />
          <NewsletterBand />
          <section className="border-t border-market-line bg-white py-8 md:py-10">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <RecentlyViewedRail title="Recently viewed" />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
