"use client";

import { useCallback, useEffect, useState } from "react";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductRail } from "@/components/storefront/product-rail";

const POLL_MS = 12000;

/**
 * Real-time personalised product rail shown to signed-in shoppers. It polls
 * the live catalog and slides automatically, pausing while the shopper
 * interacts with it.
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
    const timer = window.setInterval(load, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  if (!products.length) return null;

  const firstName = (viewerName || "").trim().split(/\s+/)[0] || null;

  return (
    <ProductRail
      eyebrow={
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-dot" aria-hidden />
          {live ? "Live for you" : "For you"}
        </span>
      }
      title={firstName ? `${title}, ${firstName}` : title}
      subtitle={subtitle}
      href="/products"
      actionLabel="Go to marketplace"
      autoScroll
      autoScrollInterval={6000}
      itemClassName="w-[160px] sm:w-[184px] lg:w-[calc((100%-5rem)/5)]"
      className="border-y border-market-line bg-white"
      fadeClassName="from-white"
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </ProductRail>
  );
}
