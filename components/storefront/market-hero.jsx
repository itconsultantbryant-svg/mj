import Link from "next/link";
import { ArrowRight, RotateCcw, ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { BACKGROUND_IMAGES } from "@/lib/brand";
import { resolveMediaUrl } from "@/lib/upload-url";

/**
 * Split marketplace hero: editorial copy and trust markers on the left, a
 * lifestyle image with a floating discount badge on the right.
 *
 * @param {{
 *   heroImage?: string | null;
 *   isLoggedIn?: boolean;
 *   firstName?: string | null;
 * }} props
 */
export function MarketHero({ heroImage, isLoggedIn = false, firstName = null }) {
  const image = resolveMediaUrl(heroImage || BACKGROUND_IMAGES.shoppingPodium);

  return (
    <section className="relative overflow-hidden bg-white">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 bg-market-soft lg:block" aria-hidden />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-60 marketing-grid lg:block"
        aria-hidden
      />
      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-8 px-4 py-9 sm:px-6 sm:py-12 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10 lg:px-8 lg:py-16">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-market-blue sm:text-[11px]">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-market-blue animate-pulse-dot" aria-hidden />
            {isLoggedIn && firstName
              ? `Welcome back, ${firstName}`
              : "Premium quality. Premium you."}
          </p>

          <h1 className="mt-3 font-display text-[2.35rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-market-ink sm:text-5xl lg:text-[3.65rem]">
            Everything You Need,
            <br />
            <span className="text-market-blue">All in One Place</span>
          </h1>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-market-muted sm:text-[15px]">
            Discover millions of products from top brands, trusted Liberian sellers,
            and fast delivery to your door.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/products"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-market-blue px-6 text-sm font-bold text-white shadow-[0_16px_30px_-16px_rgba(11,63,191,0.85)] transition hover:bg-market-deep"
            >
              Shop Now
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/products?sort=sold"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-market-line bg-white px-5 text-sm font-bold text-market-ink transition hover:border-market-blue hover:text-market-blue"
            >
              Explore Deals
            </Link>
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2.5 text-[11px] font-semibold text-market-muted sm:text-xs">
            {[
              { Icon: Truck, label: "Free Shipping" },
              { Icon: RotateCcw, label: "Easy Returns" },
              { Icon: ShieldCheck, label: "Secure Payment" },
            ].map(({ Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-market-soft text-market-blue">
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="relative aspect-[5/4] overflow-hidden rounded-[1.75rem] border border-market-line bg-market-soft shadow-[0_34px_70px_-46px_rgba(6,31,92,0.8)] sm:aspect-[4/3] lg:aspect-[5/4]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-market-night/35 via-transparent to-transparent" aria-hidden />

            <div className="absolute right-3 top-3 flex h-20 w-20 flex-col items-center justify-center rounded-full bg-market-amber text-center shadow-[0_16px_30px_-12px_rgba(217,138,11,0.8)] sm:right-5 sm:top-5 sm:h-24 sm:w-24">
              <span className="text-[8px] font-extrabold uppercase tracking-wide text-market-ink/75 sm:text-[9px]">
                Up to
              </span>
              <span className="font-display text-xl font-extrabold leading-none text-market-ink sm:text-2xl">
                60%
              </span>
              <span className="text-[8px] font-extrabold uppercase tracking-wide text-market-ink/75 sm:text-[9px]">
                Off
              </span>
            </div>
          </div>

          <div className="absolute -bottom-4 left-3 flex items-center gap-2 rounded-2xl border border-market-line bg-white px-3 py-2 shadow-lg sm:left-5 sm:px-4 sm:py-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-market-amberSoft text-market-amberDeep">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="flex items-center gap-1 text-[11px] font-bold text-market-ink">
                20,000+ shoppers
                <Star className="h-3 w-3 fill-market-amber text-market-amber" aria-hidden />
              </p>
              <p className="text-[10px] text-market-muted">trust Market Junction</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
