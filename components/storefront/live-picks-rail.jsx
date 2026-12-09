"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";

const POLL_MS = 12000;

/**
 * Real-time personalised product rail shown to signed-in shoppers in place of
 * the seller call-to-action and the marketing sections below it. It polls the
 * live catalog, slides automatically, and pauses while the shopper is
 * interacting with it.
 *
 * @param {{
 *   title?: string;
 *   subtitle?: string;
 *   initialProducts?: Record<string, unknown>[];
 *   viewerName?: string | null;
 * }} props
 */
export function LivePicksRail({
  title = "Picked for you",
  subtitle = "Fresh finds from across the marketplace, updated live.",
  initialProducts = [],
  viewerName,
}) {
  const [products, setProducts] = useState(initialProducts);
  const [live, setLive] = useState(false);
  const scroller = useRef(null);
  const paused = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/products?perPage=12&page=1", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const rows = json?.data;
      if (Array.isArray(rows) && rows.length) {
        setProducts(rows);
        setLive(true);
      }
    } catch {
      /* keep the last good list */
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => {
      const node = scroller.current;
      if (!node || paused.current) return;
      const step = node.clientWidth * 0.8;
      const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 8;
      node.scrollTo({ left: atEnd ? 0 : node.scrollLeft + step, behavior: "smooth" });
    }, 4200);
    return () => clearInterval(id);
  }, []);

  function nudge(direction) {
    const node = scroller.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: "smooth" });
  }

  if (!products.length) return null;

  return (
    <section className="border-t border-[#eadfd7] bg-[#fefaf7] py-10 md:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#c30b1d]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {live ? "Live for you" : "For you"}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0f152a] md:text-3xl">
              {viewerName ? `${title}, ${viewerName.split(" ")[0]}` : title}
            </h2>
            <p className="mt-1.5 text-sm text-[#0f152a]/60">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-full border-[#e8dcd3] bg-white text-[#0f152a] hover:bg-[#f7ece6]"
              onClick={() => nudge(-1)}
              aria-label="Scroll products left"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-full border-[#e8dcd3] bg-white text-[#0f152a] hover:bg-[#f7ece6]"
              onClick={() => nudge(1)}
              aria-label="Scroll products right"
            >
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
            <Button asChild variant="ghost" className="ml-1 text-[#c30b1d] hover:bg-[#c30b1d]/5 hover:text-[#c30b1d]">
              <Link href="/products" className="inline-flex items-center gap-1 text-sm font-semibold">
                View all
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>

        <div
          ref={scroller}
          className="scrollbar-none mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
          onMouseEnter={() => {
            paused.current = true;
          }}
          onMouseLeave={() => {
            paused.current = false;
          }}
          onTouchStart={() => {
            paused.current = true;
          }}
          onTouchEnd={() => {
            paused.current = false;
          }}
        >
          {products.map((product) => (
            <div
              key={product.id}
              className="w-[min(220px,62vw)] shrink-0 snap-start sm:w-[230px] lg:w-[calc((100%-5rem)/6)]"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
