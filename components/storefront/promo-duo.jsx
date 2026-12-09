import Link from "next/link";
import { ArrowRight, Shirt, Sofa, Sparkles } from "lucide-react";

/**
 * Two-up seasonal promotion cards rendered beneath the brand strip.
 */
export function PromoDuo() {
  return (
    <section className="py-8 md:py-10">
      <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:px-8">
        <article className="group relative flex min-h-[11rem] flex-col justify-center overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-market-amberSoft via-[#ffe7b5] to-market-amber/80 p-6 text-market-ink shadow-[0_24px_48px_-38px_rgba(217,138,11,0.9)] sm:p-7">
          <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/35 blur-2xl" aria-hidden />
          <Shirt className="absolute right-6 top-1/2 hidden h-24 w-24 -translate-y-1/2 text-market-amberDeep/25 sm:block" aria-hidden />
          <p className="relative inline-flex w-fit items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wide text-market-amberDeep">
            <Sparkles className="h-3 w-3" aria-hidden />
            Limited edit
          </p>
          <h3 className="relative mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">
            Summer Collection
          </h3>
          <p className="relative mt-1 text-sm font-bold text-market-amberDeep">Up to 50% Off</p>
          <p className="relative mt-0.5 text-xs font-medium text-market-ink/60">On fashion &amp; accessories</p>
          <Link
            href="/products?sort=sold"
            className="relative mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-market-ink px-4 py-2 text-xs font-bold text-white transition hover:bg-market-blue"
          >
            Shop collection
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </article>

        <article className="group relative flex min-h-[11rem] flex-col justify-center overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-market-blue via-market-blue to-market-deep p-6 text-white shadow-[0_24px_48px_-38px_rgba(6,31,92,0.95)] sm:p-7">
          <span className="pointer-events-none absolute -left-10 -bottom-12 h-40 w-40 rounded-full bg-market-amber/20 blur-2xl" aria-hidden />
          <Sofa className="absolute right-6 top-1/2 hidden h-24 w-24 -translate-y-1/2 text-white/15 sm:block" aria-hidden />
          <p className="relative inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wide text-white">
            <Sparkles className="h-3 w-3 text-market-amber" aria-hidden />
            Home refresh
          </p>
          <h3 className="relative mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-[1.75rem]">
            Home Essentials
          </h3>
          <p className="relative mt-1 text-sm font-bold text-market-amber">For Better Living</p>
          <p className="relative mt-0.5 text-xs font-medium text-white/65">
            Up to 40% off on home &amp; kitchen
          </p>
          <Link
            href="/products"
            className="relative mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-market-blue transition hover:bg-market-amber hover:text-market-ink"
          >
            Explore essentials
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </article>
      </div>
    </section>
  );
}
