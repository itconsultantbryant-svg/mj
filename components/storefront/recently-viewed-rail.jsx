"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { resolveMediaUrl } from "@/lib/upload-url";

const KEY = "shoplib_recent_products";

/**
 * @param {{ excludeId?: string; limit?: number; title?: string }} props
 */
export function RecentlyViewedRail({ excludeId, limit = 8, title = "Recently viewed" }) {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      const ids = (Array.isArray(raw) ? raw : [])
        .map((p) => p?.id)
        .filter((id) => id && id !== excludeId)
        .slice(0, limit);

      if (ids.length === 0) {
        setLoaded(true);
        return;
      }

      fetch(`/api/products/by-ids?ids=${encodeURIComponent(ids.join(","))}`)
        .then((r) => r.json())
        .then((j) => {
          if (cancelled) return;
          setItems(j?.data?.products || []);
          setLoaded(true);
        })
        .catch(() => {
          if (!cancelled) setLoaded(true);
        });
    } catch {
      setLoaded(true);
    }
    return () => {
      cancelled = true;
    };
  }, [excludeId, limit]);

  if (!loaded || items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-lg font-extrabold tracking-tight text-market-ink sm:text-xl">{title}</h2>
        <span className="text-[11px] font-semibold text-market-muted">{items.length} items</span>
      </div>
      <div className="scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
        {items.map((p) => (
          <Link
            key={p.id}
            href={`/products/${p.slug}`}
            className="group block w-[140px] shrink-0 snap-start overflow-hidden rounded-xl border border-market-line bg-white transition hover:-translate-y-0.5 hover:border-market-blue/35 hover:shadow-md sm:w-[160px]"
          >
            <div className="aspect-square overflow-hidden bg-market-surface">
              {p.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveMediaUrl(p.thumbnail)}
                  alt={p.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-market-muted">
                  No image
                </div>
              )}
            </div>
            <div className="p-2.5">
              <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-market-ink">{p.name}</p>
              <p className="mt-1 font-display text-sm font-extrabold text-market-blue">${p.price.toFixed(2)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
