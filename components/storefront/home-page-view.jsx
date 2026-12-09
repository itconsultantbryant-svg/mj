import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  HeadphonesIcon,
  Heart,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { RecentlyViewedRail } from "@/components/storefront/recently-viewed-rail";
import { LivePicksRail } from "@/components/storefront/live-picks-rail";
import { AutoCarousel } from "@/components/shared/auto-carousel";
import { Button } from "@/components/ui/button";
import { BACKGROUND_IMAGES, SITE_NAME } from "@/lib/brand";
import { resolveMediaUrl } from "@/lib/upload-url";

/**
 * @param {{
 *   heroBanners: { id: string; title: string; image: string; link: string | null }[];
 *   categories: { id: string; name: string; slug: string; image: string | null }[];
 *   featuredProducts: Record<string, unknown>[];
 *   trendingProducts: Record<string, unknown>[];
 *   newArrivals: Record<string, unknown>[];
 *   brands: { id: string; name: string; slug: string; logo: string | null }[];
 *   sellers: { id: string; shopName: string | null; shopSlug: string; shopLogo: string | null; shopBanner: string | null; productCount: number }[];
 *   sponsoredAds?: { id: string; title: string; image: string | null; link: string; shopName?: string | null; placement: string }[];
 *   isLoggedIn?: boolean;
 *   viewerName?: string | null;
 * }} props
 */
export function HomePageView({
  heroBanners,
  sponsoredAds = [],
  categories,
  featuredProducts,
  trendingProducts,
  newArrivals,
  brands,
  sellers,
  isLoggedIn = false,
  viewerName = null,
}) {
  const spotlightSeller = sellers[0] || null;
  const arrivals = newArrivals.slice(0, 6);
  const firstName = (viewerName || "").trim().split(/\s+/)[0] || "friend";
  const heroImage = heroBanners[0]?.image || BACKGROUND_IMAGES.shoppingPodium;

  return (
    <div className="market-cream text-[#0f152a]">
      {/* Hero — split editorial layout with the seller card on the right. */}
      <section className="relative overflow-hidden border-b border-[#eadfd7]">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage: `url(${resolveMediaUrl(heroImage)})`,
            backgroundSize: "cover",
            backgroundPosition: "left center",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#fefaf7] via-[#fefaf7]/92 to-[#fefaf7]/55"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-[#c17b65]/25 blur-3xl"
          aria-hidden
        />

        <div className="relative mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-10">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#c30b1d]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#c30b1d]" aria-hidden />
                {isLoggedIn ? `Welcome back, ${firstName}` : "Liberia's marketplace"}
              </p>

              <h1 className="mt-4 font-display text-[2.6rem] font-bold leading-[0.98] tracking-[-0.02em] text-[#0f152a] sm:text-6xl lg:text-[4.5rem]">
                Find your
                <br />
                <span className="relative inline-block text-[#c30b1d]">
                  next favorite
                  <svg
                    className="absolute -bottom-2 left-0 h-3 w-full text-[#c17b65]"
                    viewBox="0 0 300 12"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <path
                      d="M2 8c60-6 120-6 180-2 40 3 70 2 116-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mt-6 max-w-md text-sm leading-relaxed text-[#0f152a]/65 sm:text-base">
                Shop thousands of quality products from trusted Liberian sellers — with
                safe, fast delivery to your door.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  className="min-h-12 rounded-full bg-[#c30b1d] px-7 font-semibold text-white shadow-[0_14px_30px_-14px_rgba(195,11,29,0.75)] hover:bg-[#a60d1d]"
                  asChild
                >
                  <Link href="/products" className="inline-flex items-center gap-2">
                    Shop now
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="min-h-12 rounded-full border-[#0f152a]/20 bg-white/60 px-6 font-semibold text-[#0f152a] hover:bg-white"
                  asChild
                >
                  <Link href="/stores">Browse stores</Link>
                </Button>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#0f152a]/55">
                {[
                  { Icon: ShieldCheck, label: "Verified sellers" },
                  { Icon: Truck, label: "Fast delivery" },
                  { Icon: HeadphonesIcon, label: "Real support" },
                ].map(({ Icon, label }) => (
                  <li key={label} className="inline-flex items-center gap-1.5">
                    <Icon className="h-4 w-4 text-[#c30b1d]" aria-hidden />
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden lg:block">
              {isLoggedIn ? (
                <WelcomeCard firstName={firstName} />
              ) : (
                <SellerCard />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* New Arrivals — six-up grid on desktop, swipe rail on mobile. */}
      {arrivals.length > 0 ? (
        <section className="border-b border-[#eadfd7] py-10 md:py-12">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#0f152a] sm:text-3xl">
                  New Arrivals
                </h2>
                <span className="mt-2 block h-0.5 w-12 rounded-full bg-[#c30b1d]" aria-hidden />
              </div>
              <Link
                href="/products?sort=new"
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#0f152a]/70 transition hover:text-[#c30b1d]"
              >
                View all
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <div className="scrollbar-none mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-6 lg:gap-4 lg:overflow-visible lg:pb-0">
              {arrivals.map((product) => (
                <div
                  key={product.id}
                  className="w-[min(200px,58vw)] shrink-0 snap-start sm:w-[220px] lg:w-auto lg:min-w-0"
                >
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {isLoggedIn ? (
        /* Signed-in shoppers get live, personalised products in place of the
           seller CTA and all marketing sections below it. */
        <LivePicksRail viewerName={viewerName} initialProducts={newArrivals} />
      ) : (
        <>
          {/* Mobile seller CTA (desktop shows this inside the hero card). */}
          <section className="border-b border-[#eadfd7] bg-[#fbf0ea] px-4 py-10 sm:px-6 lg:hidden">
            <div className="mx-auto max-w-xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
                Grow with {SITE_NAME}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0f152a]">
                Open your online shop
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#0f152a]/65">
                Start selling on {SITE_NAME} and reach customers across Liberia.
              </p>
              <Button
                size="lg"
                className="mt-6 min-h-11 rounded-full bg-[#c30b1d] px-6 font-semibold text-white hover:bg-[#a60d1d]"
                asChild
              >
                <Link href="/seller/register" className="inline-flex items-center gap-2">
                  Sell on {SITE_NAME}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </section>

          {/* Seller Spotlight */}
          {spotlightSeller ? (
            <section className="border-b border-[#eadfd7] py-10 md:py-14">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-[#0f152a] sm:text-3xl">
                      Seller Spotlight
                    </h2>
                    <span className="mt-2 block h-0.5 w-12 rounded-full bg-[#c30b1d]" aria-hidden />
                  </div>
                  <Link
                    href="/stores"
                    className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#0f152a]/70 transition hover:text-[#c30b1d]"
                  >
                    All stores
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>

                <div className="mt-7 grid overflow-hidden rounded-3xl border border-[#eadfd7] bg-white shadow-[0_24px_60px_-44px_rgba(15,21,42,0.6)] lg:grid-cols-[1.05fr_1fr]">
                  <div className="relative min-h-56 overflow-hidden bg-[#0f152a] lg:min-h-72">
                    {spotlightSeller.shopBanner ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(spotlightSeller.shopBanner)}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#c30b1d_0%,#7a0c18_45%,#0f152a_100%)]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f152a]/80 via-[#0f152a]/10 to-transparent" />
                    <div className="absolute bottom-5 left-5 flex items-center gap-3">
                      <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/70 bg-white shadow-lg">
                        {spotlightSeller.shopLogo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveMediaUrl(spotlightSeller.shopLogo)}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Store className="h-6 w-6 text-[#c30b1d]" aria-hidden />
                        )}
                      </span>
                      <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#c30b1d]">
                        Featured shop
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                    <h3 className="font-display text-2xl font-bold tracking-tight text-[#0f152a] sm:text-3xl">
                      {spotlightSeller.shopName || spotlightSeller.shopSlug}
                    </h3>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#c17b65]">
                      <Star className="h-4 w-4 fill-current" aria-hidden />
                      4.8 · {spotlightSeller.productCount} product
                      {spotlightSeller.productCount === 1 ? "" : "s"} available
                    </p>
                    <p className="mt-4 text-sm leading-relaxed text-[#0f152a]/65">
                      Meet one of our top sellers on {SITE_NAME}. Discover hand-picked
                      fashion, accessories, and everyday essentials, delivered anywhere in
                      Liberia.
                    </p>
                    <div className="mt-6">
                      <Button
                        size="lg"
                        className="min-h-11 rounded-full bg-[#0f152a] px-6 font-semibold text-white hover:bg-[#c30b1d]"
                        asChild
                      >
                        <Link
                          href={`/shop/${spotlightSeller.shopSlug}`}
                          className="inline-flex items-center gap-2"
                        >
                          Visit store
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* Shop by department */}
          {categories.length > 0 ? (
            <section className="border-b border-[#eadfd7] bg-[#fbf7f3] py-10 md:py-14">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
                      Categories
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0f152a] sm:text-3xl">
                      Shop by department
                    </h2>
                  </div>
                  <Button
                    variant="ghost"
                    className="text-[#0f152a]/70 hover:bg-[#c30b1d]/5 hover:text-[#c30b1d]"
                    asChild
                  >
                    <Link href="/products" className="inline-flex items-center gap-1 text-sm font-semibold">
                      View all products
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </div>

                <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                  {categories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/category/${category.slug}`}
                        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#efe4dc] bg-white transition hover:-translate-y-0.5 hover:border-[#c30b1d]/30 hover:shadow-[0_18px_30px_-24px_rgba(15,21,42,0.5)]"
                      >
                        <div className="relative aspect-[4/3] w-full bg-[#f7ece6]">
                          {category.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={resolveMediaUrl(category.image)}
                              alt=""
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0f152a]/10 to-[#c17b65]/20 font-display text-2xl font-bold text-[#0f152a]/35">
                              {category.name.slice(0, 1)}
                            </div>
                          )}
                        </div>
                        <p className="line-clamp-2 px-3 py-3 text-sm font-semibold leading-snug text-[#0f152a]">
                          {category.name}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {/* Trending — auto-sliding carousel */}
          {trendingProducts.length > 0 ? (
            <section className="border-b border-[#eadfd7] py-10 md:py-14">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <AutoCarousel
                  eyebrow="Trending"
                  title="Hot right now"
                  subtitle="Best-selling picks from shops across Liberia."
                  autoPlayInterval={4200}
                  action={
                    <Button
                      variant="outline"
                      className="rounded-full border-[#0f152a]/15 bg-white"
                      asChild
                    >
                      <Link href="/products?sort=sold" className="inline-flex items-center gap-1">
                        Shop trending
                        <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </Button>
                  }
                >
                  {trendingProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </AutoCarousel>
              </div>
            </section>
          ) : null}

          {/* Featured / staff picks */}
          {featuredProducts.length > 0 ? (
            <section className="border-b border-[#eadfd7] py-10 md:py-14">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="max-w-2xl">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
                    Featured
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0f152a] sm:text-3xl">
                    Staff picks
                  </h2>
                  <p className="mt-2 text-sm text-[#0f152a]/60">
                    Highlighted products from our sellers.
                  </p>
                </div>
                <ul className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {featuredProducts.slice(0, 8).map((p) => (
                    <li key={p.id} className="min-w-0">
                      <ProductCard product={p} />
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {/* Sponsored shops */}
          {sponsoredAds.length > 0 ? (
            <section className="border-b border-[#eadfd7] bg-[#fbf7f3] py-10">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
                      Sponsored
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-[#0f152a] sm:text-2xl">
                      Promoted on {SITE_NAME}
                    </h2>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-full border-[#0f152a]/15 bg-white" asChild>
                    <Link href="/stores">Find stores</Link>
                  </Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sponsoredAds.slice(0, 6).map((ad) => (
                    <Link
                      key={ad.id}
                      href={ad.link}
                      className="group overflow-hidden rounded-2xl border border-[#efe4dc] bg-white transition hover:-translate-y-0.5 hover:border-[#c30b1d]/30 hover:shadow-lg"
                    >
                      {ad.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(ad.image)}
                          alt={ad.title}
                          className="h-36 w-full object-cover transition group-hover:scale-[1.02]"
                        />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-[#f7ece6] text-sm text-[#0f152a]/50">
                          {ad.title}
                        </div>
                      )}
                      <div className="p-4">
                        <p className="font-semibold text-[#0f152a]">{ad.title}</p>
                        {ad.shopName ? (
                          <p className="text-xs text-[#0f152a]/55">{ad.shopName}</p>
                        ) : null}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Brands */}
          {brands.length > 0 ? (
            <section className="border-b border-[#eadfd7] py-10 md:py-12">
              <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
                    Brands
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-[#0f152a] sm:text-2xl">
                    Shop by brand
                  </h2>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  {brands.map((brand) => (
                    <Link
                      key={brand.id}
                      href={`/products?brand=${encodeURIComponent(brand.slug)}`}
                      className="flex h-14 min-w-[7.5rem] items-center justify-center rounded-2xl border border-[#efe4dc] bg-white px-4 py-2 transition hover:border-[#c30b1d]/30 hover:shadow-sm"
                    >
                      {brand.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(brand.logo)}
                          alt={brand.name}
                          className="max-h-8 max-w-[100px] object-contain grayscale transition hover:grayscale-0"
                        />
                      ) : (
                        <span className="text-center text-xs font-semibold leading-tight text-[#0f152a]">
                          {brand.name}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Recently viewed */}
          <section className="py-10">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
              <RecentlyViewedRail title="Recently viewed" />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SellerCard() {
  return (
    <aside className="relative overflow-hidden rounded-[2rem] border border-[#eadfd7] bg-[#fbf0ea] p-7 shadow-[0_30px_70px_-50px_rgba(15,21,42,0.7)] sm:p-9">
      <span
        className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#c17b65]/25 blur-2xl"
        aria-hidden
      />
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
        For sellers
      </p>
      <h2 className="mt-3 font-display text-3xl font-bold leading-[1.02] tracking-tight text-[#0f152a]">
        Open your
        <br />
        online shop
      </h2>
      <p className="mt-4 text-sm leading-relaxed text-[#0f152a]/65">
        Start selling on {SITE_NAME} and reach customers across Liberia — from
        anywhere, anytime.
      </p>
      <ul className="mt-5 space-y-2 text-sm text-[#0f152a]/75">
        {[
          "Free shop setup",
          "Seller dashboard and payouts",
          "Trusted delivery partners",
        ].map((item) => (
          <li key={item} className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#c30b1d]" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        className="mt-7 min-h-11 w-full rounded-full bg-[#0f152a] font-semibold text-white hover:bg-[#c30b1d]"
        asChild
      >
        <Link href="/seller/register" className="inline-flex items-center justify-center gap-2">
          Sell on {SITE_NAME}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </Button>
      <p className="mt-3 text-center text-[11px] text-[#0f152a]/50">
        Already selling?{" "}
        <Link href="/seller/login" className="font-semibold text-[#c30b1d] hover:underline">
          Seller login
        </Link>
      </p>
    </aside>
  );
}

function WelcomeCard({ firstName }) {
  const links = [
    { href: "/dashboard/orders", label: "Orders", Icon: Package },
    { href: "/dashboard/wishlist", label: "Wishlist", Icon: Heart },
    { href: "/dashboard/wallet", label: "Wallet", Icon: Wallet },
  ];

  return (
    <aside className="rounded-[2rem] border border-[#eadfd7] bg-white p-7 shadow-[0_30px_70px_-50px_rgba(15,21,42,0.6)] sm:p-8">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-[#c30b1d]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c30b1d]">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Member
      </p>
      <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#0f152a]">
        Welcome back, {firstName}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#0f152a]/60">
        Your orders, saved items, and wallet are ready whenever you are.
      </p>
      <div className="mt-6 grid grid-cols-3 gap-2">
        {links.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-2 rounded-2xl border border-[#efe4dc] bg-[#fbf7f3] px-2 py-4 text-[11px] font-semibold text-[#0f152a] transition hover:border-[#c30b1d]/30 hover:text-[#c30b1d]"
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </Link>
        ))}
      </div>
      <Button
        size="lg"
        className="mt-6 min-h-11 w-full rounded-full bg-[#c30b1d] font-semibold text-white hover:bg-[#a60d1d]"
        asChild
      >
        <Link href="/dashboard" className="inline-flex items-center justify-center gap-2">
          Go to my dashboard
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </Button>
    </aside>
  );
}
