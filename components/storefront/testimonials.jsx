"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { BadgeCheck, Quote, Star } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Live customer reviews rail for the home page. Slides automatically and
 * pauses while the shopper interacts with it.
 *
 * @param {{ reviews?: { id: string; rating: number; title?: string | null; body?: string | null; customerName: string; productName?: string | null; productSlug?: string | null }[] }} props
 */
export function Testimonials({ reviews = [] }) {
  const scroller = useRef(null);
  const paused = useRef(false);

  useEffect(() => {
    const node = scroller.current;
    if (!node || reviews.length < 2) return;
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
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 0) return;
      const step = 336;
      const next = node.scrollLeft >= max - 8 ? 0 : Math.min(node.scrollLeft + step, max);
      node.scrollTo({ left: next, behavior: "smooth" });
    }, 4500);

    return () => {
      window.clearInterval(timer);
      node.removeEventListener("pointerenter", pause);
      node.removeEventListener("pointerleave", resume);
      node.removeEventListener("focusin", pause);
      node.removeEventListener("focusout", resume);
      node.removeEventListener("touchstart", pause);
      node.removeEventListener("touchend", resume);
    };
  }, [reviews.length]);

  if (!reviews.length) return null;

  return (
    <section className="overflow-hidden py-8 md:py-10" aria-label="Customer reviews">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-dot" aria-hidden />
              Shopper stories · Live reviews
            </p>
            <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl">
              Loved by shoppers across Liberia
            </h2>
          </div>
          <p className="text-xs font-semibold text-market-muted">
            {reviews.length} recent verified review{reviews.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <div className="mx-auto mt-5 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          ref={scroller}
          className="scrollbar-none flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4"
          tabIndex={0}
          aria-label="Customer reviews carousel"
        >
          {reviews.map((review) => {
            const quote = review.body?.trim() || review.title?.trim() || "Great experience shopping on Market Junction.";
            return (
              <article
                key={review.id}
                className="flex w-[300px] shrink-0 snap-start flex-col rounded-2xl border border-market-line bg-white p-5 shadow-[0_18px_36px_-34px_rgba(6,31,92,0.55)] sm:w-[340px]"
              >
                <div className="flex items-center justify-between">
                  <Quote className="h-6 w-6 text-market-amber/70" aria-hidden />
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-emerald-700">
                    <BadgeCheck className="h-3 w-3" aria-hidden />
                    Verified buyer
                  </span>
                </div>
                <div
                  className="mt-2 flex gap-0.5 text-market-amber"
                  aria-label={`${review.rating} out of 5 stars`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        "h-3.5 w-3.5",
                        i < review.rating ? "fill-current" : "text-market-line"
                      )}
                      aria-hidden
                    />
                  ))}
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-market-ink/70">{quote}</p>
                <div className="mt-4 flex items-center gap-2 border-t border-market-line pt-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-market-soft font-display text-xs font-extrabold text-market-blue">
                    {(review.customerName || "M").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-market-ink">{review.customerName}</p>
                    {review.productName ? (
                      review.productSlug ? (
                        <Link
                          href={`/products/${review.productSlug}`}
                          className="block truncate text-[10px] font-medium text-market-muted transition hover:text-market-blue"
                        >
                          Bought: {review.productName}
                        </Link>
                      ) : (
                        <p className="truncate text-[10px] text-market-muted">
                          Bought: {review.productName}
                        </p>
                      )
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
