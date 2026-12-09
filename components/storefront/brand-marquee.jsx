import Link from "next/link";
import { resolveMediaUrl } from "@/lib/upload-url";

/**
 * Continuously scrolling brand strip. The list is duplicated so the marquee
 * loops seamlessly, and hover pauses the animation.
 *
 * @param {{ brands: { id: string; name: string; slug: string; logo?: string | null }[] }} props
 */
export function BrandMarquee({ brands = [] }) {
  if (!brands.length) return null;
  const loop = [...brands, ...brands];

  return (
    <section className="overflow-hidden border-y border-market-line bg-white py-7 md:py-8">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
            Trusted by top brands
          </p>
          <p className="text-xs text-market-muted">Shop official products from names you know</p>
        </div>
      </div>

      <div className="relative mt-5">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent" aria-hidden />
        <div className="flex w-max animate-marquee items-center gap-3 hover:[animation-play-state:paused]">
          {loop.map((brand, index) => (
            <Link
              key={`${brand.id}-${index}`}
              href={`/products?brand=${encodeURIComponent(brand.slug)}`}
              aria-hidden={index >= brands.length}
              tabIndex={index >= brands.length ? -1 : 0}
              className="flex h-12 min-w-[7.5rem] items-center justify-center rounded-xl border border-market-line bg-market-surface px-4 transition hover:border-market-blue/35 hover:bg-market-soft sm:h-14 sm:min-w-[8.5rem]"
            >
              {brand.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(brand.logo)}
                  alt={brand.name}
                  className="max-h-7 max-w-[7rem] object-contain grayscale transition hover:grayscale-0"
                />
              ) : (
                <span className="text-center font-display text-sm font-extrabold tracking-tight text-market-ink/75">
                  {brand.name}
                </span>
              )}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
