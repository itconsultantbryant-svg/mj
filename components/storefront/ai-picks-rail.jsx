"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductRail } from "@/components/storefront/product-rail";
import { getVisitorKey } from "@/lib/analytics/track-client";

/**
 * AI-personalized rail for signed-in customers on the home page, based on
 * their own views, searches, orders, wishlist and payment history.
 */
export function AiPicksRail() {
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState("");
  const [basis, setBasis] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const vk = getVisitorKey();
    fetch(`/api/customer/recommendations`, {
      cache: "no-store",
      headers: vk ? { "X-Visitor-Key": vk } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const data = json?.data;
        if (Array.isArray(data?.products)) {
          setProducts(data.products);
          setSummary(data.aiSummary || "");
          setBasis(Array.isArray(data.basis) ? data.basis : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || !products.length) return null;

  return (
    <ProductRail
      eyebrow={
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-market-amberDeep" aria-hidden />
          AI picks for you
        </span>
      }
      title="Recommended for you"
      subtitle={
        summary ||
        (basis.length
          ? `Based on ${basis.join(" · ")}.`
          : "Picked from your views, orders and wishlist.")
      }
      href="/products"
      actionLabel="View all"
      autoScroll
      itemClassName="w-[132px] sm:w-[148px]"
      className="border-y border-market-line bg-white"
      fadeClassName="from-white"
    >
      {products.map((product) => (
        <ProductCard key={product.id} product={product} compact />
      ))}
    </ProductRail>
  );
}
