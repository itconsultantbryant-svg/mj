"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Flame, Star } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { getProductGalleryImages } from "@/lib/product-images";

/**
 * Vertical auto-scrolling "hot items" column for the products page left
 * rail. The list is duplicated so the loop is seamless, and hover pauses.
 *
 * @param {{ products: Record<string, any>[]; limit?: number }} props
 */
export function HotItemsRail({ products = [], limit = 10 }) {
  const top = products.slice(0, limit);
  const loop = [...top, ...top];

  if (!top.length) return null;

  return (
    <div
      className="hot-scroll relative flex max-h-[560px] flex-col gap-2 overflow-y-auto rounded-2xl border border-market-line bg-white p-2.5 shadow-[0_18px_40px_-36px_rgba(6,31,92,0.6)] lg:max-h-[640px]"
      aria-label="Hot items"
    >
      {loop.map((product, index) => {
        const images = getProductGalleryImages({
          thumbnail: product.thumbnail,
          images: product.images,
        });
        const image = images[0] || product.thumbnail || "/placeholder-product.svg";
        const hasDiscount = product.comparePrice && product.comparePrice > product.price;
        const discount = hasDiscount
          ? Math.round((1 - product.price / product.comparePrice) * 100)
          : 0;
        const rank = index % top.length;

        return (
          <Link
            key={`${product.id}-${index}`}
            href={`/products/${product.slug}`}
            aria-hidden={index >= top.length}
            tabIndex={index >= top.length ? -1 : 0}
            className="group flex shrink-0 items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-market-soft"
          >
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-market-surface">
              <MediaImage
                src={image}
                alt={product.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              {rank < 3 ? (
                <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-market-blue px-1.5 py-px text-[8px] font-extrabold text-white">
                  <Flame className="h-2.5 w-2.5" aria-hidden />#{rank + 1}
                </span>
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-bold leading-snug text-market-ink transition group-hover:text-market-blue">
                {product.name}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[9px] font-semibold text-market-muted">
                <Star className="h-2.5 w-2.5 fill-market-amber text-market-amber" aria-hidden />
                {(product.averageRating || 0).toFixed(1)} ({product.totalReviews || 0})
                {product.totalSold ? <span>· {product.totalSold} sold</span> : null}
              </span>
              <span className="mt-0.5 flex items-baseline gap-1.5">
                <span className="font-display text-[13px] font-extrabold tabular-nums text-market-blue">
                  ${product.price.toFixed(2)}
                </span>
                {hasDiscount ? (
                  <>
                    <span className="text-[9px] font-medium text-market-muted line-through">
                      ${product.comparePrice.toFixed(2)}
                    </span>
                    <span className="rounded-full bg-market-amber px-1 py-px text-[8px] font-extrabold text-market-ink">
                      -{discount}%
                    </span>
                  </>
                ) : null}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
