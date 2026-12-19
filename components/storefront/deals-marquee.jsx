"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, BadgePercent, Flame } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";

/**
 * Continuous auto-sliding deals rail: discounted products move left on a
 * loop and pause on hover/focus/touch. Used for hot deals on the products
 * page and discount deals on the home page.
 *
 * @param {{
 *   title?: string;
 *   eyebrow?: string;
 *   subtitle?: string;
 *   href?: string;
 *   actionLabel?: string;
 *   products: Record<string, any>[];
 *   voucher?: string;
 * }} props
 */
export function DealsMarquee({
  title = "Hot Deals",
  eyebrow = "Spinning deals",
  subtitle,
  href,
  actionLabel = "View all deals",
  products = [],
  voucher,
}) {
  const scroller = useRef(null);
  const paused = useRef(false);

  useEffect(() => {
    const node = scroller.current;
    if (!node || products.length < 2) return;
    const pause = () => {
      paused.current = true;
    };
    const resume = () => {
      paused.current = false;
    };
    node.addEventListener("pointerenter", pause);
    node.addEventListener("pointerleave", resume);
    node.addEventListener("focusin", pause);
    node.addEventListener("focusout", resume);
    node.addEventListener("touchstart", pause, { passive: true });
    node.addEventListener("touchend", resume, { passive: true });

    const timer = window.setInterval(() => {
      if (paused.current || document.visibilityState !== "visible") return;
      const half = node.scrollWidth / 2;
      if (half <= node.clientWidth) return;
      if (node.scrollLeft >= half) {
        node.scrollLeft = 0;
      }
      node.scrollBy({ left: 2, behavior: "auto" });
    }, 24);

    return () => {
      window.clearInterval(timer);
      node.removeEventListener("pointerenter", pause);
      node.removeEventListener("pointerleave", resume);
      node.removeEventListener("focusin", pause);
      node.removeEventListener("focusout", resume);
      node.removeEventListener("touchstart", pause);
      node.removeEventListener("touchend", resume);
    };
  }, [products.length]);

  if (!products.length) return null;

  return (
    <section className="border-y border-market-line bg-white py-7 md:py-9" aria-label={title}>
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
              <Flame className="h-3.5 w-3.5 text-market-amberDeep" aria-hidden />
              {eyebrow}
            </p>
            <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-market-muted sm:text-sm">{subtitle}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {voucher ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-market-amberDeep/50 bg-market-amberSoft px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-market-amberDeep">
                <BadgePercent className="h-3.5 w-3.5" aria-hidden />
                {voucher}
              </span>
            ) : null}
            {href ? (
              <Link
                href={href}
                className="inline-flex items-center gap-1 rounded-full bg-market-soft px-3.5 py-2 text-xs font-bold text-market-blue transition hover:bg-market-blue hover:text-white"
              >
                {actionLabel}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="relative mt-5">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent sm:w-16" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent sm:w-16" aria-hidden />
        <div
          ref={scroller}
          className="scrollbar-none flex gap-3 overflow-x-auto px-4 pb-2 sm:gap-3.5 sm:px-6 lg:px-8"
          tabIndex={0}
          aria-label={`${title} carousel`}
        >
          {[...products, ...products].map((product, index) => (
            <div
              key={`${product.id}-${index}`}
              className="w-[132px] shrink-0 sm:w-[148px]"
              aria-hidden={index >= products.length}
            >
              <ProductCard product={product} compact />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
