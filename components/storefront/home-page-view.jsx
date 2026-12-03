import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  HeadphonesIcon,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
} from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { RecentlyViewedRail } from "@/components/storefront/recently-viewed-rail";
import { AutoCarousel } from "@/components/shared/auto-carousel";
import { Button } from "@/components/ui/button";
import { BACKGROUND_IMAGES, SITE_NAME, SITE_TAGLINE } from "@/lib/brand";
import { resolveMediaUrl } from "@/lib/upload-url";
import { StorefrontHeroBackdrop } from "@/components/storefront/storefront-hero-backdrop";

/**
 * @param {{\n *   heroBanners: { id: string; title: string; image: string; link: string | null }[];\n *   categories: { id: string; name: string; slug: string; image: string | null }[];\n *   featuredProducts: Record<string, unknown>[];\n *   trendingProducts: Record<string, unknown>[];\n *   newArrivals: Record<string, unknown>[];\n *   brands: { id: string; name: string; slug: string; logo: string | null }[];\n *   sellers: { id: string; shopName: string | null; shopSlug: string; shopLogo: string | null; shopBanner: string | null; productCount: number }[];\n *   sponsoredAds?: { id: string; title: string; image: string | null; link: string; shopName?: string | null; placement: string }[];\n * }} props\n */
export function HomePageView({
  heroBanners,
  sponsoredAds = [],
  categories,
  featuredProducts,
  trendingProducts,
  newArrivals,
  brands,
  sellers,
}) {
  const primaryBanner = heroBanners[0];
  const secondaryBanners = heroBanners.slice(1);

  return (
    <div className="relative overflow-hidden">
      {/* Hero — restored large campaign banner with admin promo banners */}
      <StorefrontHeroBackdrop tall>
        <div className="mb-8 max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden />
            Built for Liberia
          </p>
          <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.08]">
            Shop across Liberia.
            <br />
            <span className="text-white/90">Delivered safely, fast.</span>
          </h1>
          <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-white/85 sm:text-base">
            {SITE_TAGLINE}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="min-h-11 border-0 bg-accent px-6 font-semibold text-white shadow-lg shadow-black/20 hover:bg-accent/90"
              asChild
            >
              <Link href="/products" className="inline-flex items-center gap-2">
                Shop all products
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-11 border-white/35 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
              asChild
            >
              <Link href="/seller/register">Start selling</Link>
            </Button>
          </div>
        </div>

        {primaryBanner ? (
          <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch lg:gap-6">
            <Link
              href={primaryBanner.link || "/products"}
              className="group relative flex min-h-[210px] overflow-hidden rounded-2xl border border-white/20 bg-black/20 shadow-xl ring-1 ring-white/10 transition hover:shadow-2xl lg:col-span-7 lg:min-h-[280px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveMediaUrl(primaryBanner.image)}
                alt={primaryBanner.title}
                className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#00184A]/95 via-primary/55 to-transparent" />
              <div className="relative mt-auto flex w-full flex-col justify-end p-5 sm:p-7 lg:p-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/75">
                  Featured on {SITE_NAME}
                </p>
                <p className="mt-1 max-w-lg text-2xl font-bold leading-tight text-white sm:text-3xl">
                  {primaryBanner.title}
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-white/90">
                  Shop the collection
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                </span>
              </div>
            </Link>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-rows-2 lg:gap-6">
              {secondaryBanners.map((banner) => (
                <Link
                  key={banner.id}
                  href={banner.link || "/products"}
                  className="group relative flex min-h-[140px] overflow-hidden rounded-2xl border border-white/20 bg-black/20 shadow-lg ring-1 ring-white/10 transition hover:shadow-xl sm:min-h-[160px]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveMediaUrl(banner.image)}
                    alt={banner.title}
                    className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#00184A]/90 to-transparent" />
                  <div className="relative flex h-full flex-col justify-center p-4 sm:p-5">
                    <p className="text-sm font-semibold text-white sm:text-base">{banner.title}</p>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-white/80">
                      Explore
                      <ArrowRight className="h-3 w-3" aria-hidden />
                    </span>
                  </div>
                </Link>
              ))}
              {secondaryBanners.length === 0 ? (
                <div className="flex min-h-[140px] flex-col justify-center rounded-2xl border border-dashed border-white/30 bg-white/10 p-5 backdrop-blur-sm sm:min-h-[160px] lg:flex-1">
                  <p className="text-sm font-medium text-white">Deals &amp; drops</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/75">
                    Promotional banners from your admin panel appear here beside the main hero.
                  </p>
                  <Button className="mt-4 w-fit border-0 bg-accent text-white hover:bg-accent/90" size="sm" asChild>
                    <Link href="/products">Browse catalog</Link>
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        <ul className="mt-8 grid w-full gap-4 border-t border-white/20 pt-6 text-white sm:grid-cols-3 sm:gap-6">
          {[
            {
              Icon: Truck,
              title: "Safe, fast delivery",
              body: "Reliable delivery across Liberia.",
            },
            {
              Icon: ShieldCheck,
              title: "Shop with confidence",
              body: "Verified sellers, secure payments.",
            },
            {
              Icon: HeadphonesIcon,
              title: "Support that answers",
              body: "We help with every order.",
            },
          ].map(({ Icon, title, body }) => (
            <li
              key={title}
              className="flex gap-3 rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm sm:flex-col sm:items-start"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/25 text-white">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-semibold leading-none text-sm">{title}</p>
                <p className="mt-0.5 text-xs leading-snug text-white/75">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </StorefrontHeroBackdrop>

      {/* Sponsored shops */}
      {sponsoredAds.length > 0 ? (
        <section className="border-b border-border/60 bg-muted/20 py-10">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Sponsored</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight">Promoted on {SITE_NAME}</h2>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/stores">Find stores</Link>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sponsoredAds.slice(0, 6).map((ad) => (
                <Link
                  key={ad.id}
                  href={ad.link}
                  className="group overflow-hidden rounded-xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  {ad.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(ad.image)}
                      alt={ad.title}
                      className="h-36 w-full object-cover transition group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-36 items-center justify-center bg-muted text-sm text-muted-foreground">
                      {ad.title}
                    </div>
                  )}
                  <div className="p-4">
                    <p className="font-semibold">{ad.title}</p>
                    {ad.shopName ? <p className="text-xs text-muted-foreground">{ad.shopName}</p> : null}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Trending products — auto-sliding carousel */}
      {trendingProducts.length > 0 ? (
        <section className="relative overflow-hidden border-y border-border/60 bg-gradient-to-b from-[#EEF4FF] via-background to-[#FFF5F5] py-10 md:py-14">
          <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <AutoCarousel
              eyebrow="Trending"
              title="Hot right now"
              subtitle="Best-selling picks from shops across Liberia."
              autoPlayInterval={4000}
              action={
                <Button variant="outline" className="border-primary/25 bg-background/80" asChild>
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

      {/* Promo band */}
      <section className="relative overflow-hidden bg-[#FBF7F4] py-10 md:py-14">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${BACKGROUND_IMAGES.shoppingPodium})`,
            backgroundSize: "cover",
            backgroundPosition: "right center",
          }}
          aria-hidden
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#FBF7F4] via-[#FBF7F4]/90 to-transparent" aria-hidden />
        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-lg">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Curated for you</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-primary md:text-3xl">
              Find your next favorite
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
              From everyday essentials to standout finds — delivered anywhere in Liberia.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button className="min-h-11 px-6 font-semibold" asChild>
                <Link href="/products" className="inline-flex items-center gap-2">
                  Explore the catalog
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
              <Button variant="outline" className="min-h-11 border-primary/20 bg-white/70" asChild>
                <Link href="/stores">Browse stores</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="py-10 md:py-14 lg:py-18">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex max-w-2xl flex-col gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Featured</p>
            <h2 className="text-2xl font-bold tracking-tight md:text-3xl">Staff picks</h2>
            <p className="text-sm text-muted-foreground md:text-base">Highlighted products from our sellers.</p>
          </div>
          {featuredProducts.length === 0 ? (
            <p className="mt-10 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              Mark products as featured in admin to fill this grid.
            </p>
          ) : (
            <ul className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
              {featuredProducts.map((p) => (
                <li key={p.id} className="min-w-0">
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Brands */}
      {brands.length > 0 ? (
        <section className="border-y border-border/60 bg-muted/25 py-10 md:py-12">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-2 text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Brands</p>
              <h2 className="text-xl font-bold tracking-tight md:text-2xl">Shop by brand</h2>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:justify-start md:gap-4">
              {brands.map((b) => (
                <Link
                  key={b.id}
                  href={`/products?brand=${encodeURIComponent(b.slug)}`}
                  className="flex h-14 min-w-[7.5rem] items-center justify-center rounded-xl border border-border/80 bg-background px-4 py-2 shadow-sm transition hover:border-primary/30 hover:shadow md:h-16 md:min-w-[8.5rem]"
                >
                  {b.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(b.logo)}
                      alt={b.name}
                      className="max-h-9 max-w-[100px] object-contain grayscale transition hover:grayscale-0 md:max-h-10"
                    />
                  ) : (
                    <span className="text-center text-xs font-semibold leading-tight text-foreground md:text-sm">
                      {b.name}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* New arrivals — horizontal on small screens */}
      {newArrivals.length > 0 ? (
        <section className="border-b border-border/60 bg-muted/20 py-10 md:py-14">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Just in</p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">New arrivals</h2>
                <p className="mt-1 text-sm text-muted-foreground">Fresh listings from the catalog.</p>
              </div>
              <Button variant="ghost" className="self-start text-primary hover:text-primary sm:self-auto" asChild>
                <Link href="/products" className="inline-flex items-center gap-1">
                  See all
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </div>
            <div className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
              {newArrivals.map((p) => (
                <div key={p.id} className="w-[min(280px,78vw)] shrink-0 snap-start sm:w-auto sm:min-w-0">
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Sellers — auto-sliding carousel */}
      {sellers.length > 0 ? (
        <section className="relative overflow-hidden py-10 md:py-14 lg:py-18">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent"
            aria-hidden
          />
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
            <AutoCarousel
              eyebrow="Marketplace"
              title="Meet our sellers"
              subtitle={`Independent shops on ${SITE_NAME} — visit them anytime, from anywhere.`}
              autoPlayInterval={5000}
              itemClassName="w-[min(300px,82vw)] sm:w-[min(320px,45vw)] lg:w-[min(300px,28vw)]"
            >
              {sellers.map((s) => (
                <Link
                  key={s.id}
                  href={`/shop/${s.shopSlug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-md ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl"
                >
                  <div className="relative h-32 w-full bg-muted md:h-36">
                    {s.shopBanner ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveMediaUrl(s.shopBanner)}
                        alt=""
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-primary/25 via-primary/10 to-accent/20" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    <div className="absolute -bottom-8 left-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-card shadow-lg ring-2 ring-primary/20">
                      {s.shopLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={resolveMediaUrl(s.shopLogo)} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Store className="h-7 w-7 text-primary" aria-hidden />
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col px-5 pb-5 pt-11">
                    <p className="text-lg font-bold leading-tight">{s.shopName || s.shopSlug}</p>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {s.productCount} product{s.productCount === 1 ? "" : "s"} in catalog
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                      Visit shop
                      <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </div>
                </Link>
              ))}
            </AutoCarousel>
          </div>
        </section>
      ) : null}

      {/* Recently viewed */}
      <section className="border-t border-border/60 py-10">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <RecentlyViewedRail title="Recently viewed" />
        </div>
      </section>

      {/* Seller CTA */}
      <section className="relative overflow-hidden border-t border-primary/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={BACKGROUND_IMAGES.sellerPackaging}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-primary via-primary/90 to-primary/25"
          aria-hidden
        />
        <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 md:py-20 lg:px-8">
          <div className="max-w-xl text-white">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">Become a seller</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">
              Open your online shop on {SITE_NAME}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/80 md:text-base">
              Reach shoppers across Liberia, manage orders from one dashboard, and get paid securely — whether
              you sell from Monrovia or anywhere else.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-white/90">
              {["Free shop setup", "Seller dashboard and payouts", "Safe, fast delivery partners"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-white" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" className="min-h-11 px-8 font-semibold" asChild>
                <Link href="/seller/register">Start selling</Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="min-h-11 border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                asChild
              >
                <Link href="/seller/login">Seller login</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Categories / shop by department — final section before the footer */}
      <section className="relative border-t border-border/60 bg-muted/20 py-12 md:py-14 lg:py-18">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Categories</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">Shop by department</h2>
              <p className="mt-2 text-sm text-muted-foreground md:text-base">
                Everything you need, organised the way Liberia shops.
              </p>
            </div>
            <Button variant="outline" className="shrink-0 border-primary/20 bg-background" asChild>
              <Link href="/products" className="inline-flex items-center gap-2">
                View all products
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>

          {categories.length === 0 ? (
            <p className="mt-10 rounded-xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
              No categories yet. Add them in the admin catalog.
            </p>
          ) : (
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-6 lg:gap-5">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/category/${c.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-sm ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] w-full bg-muted">
                      {c.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaUrl(c.image)}
                          alt=""
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 to-muted text-2xl font-bold text-primary/40">
                          {c.name.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-3 sm:p-4">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">{c.name}</p>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent opacity-0 transition group-hover:opacity-100">
                        Shop now <ArrowRight className="h-3 w-3" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
