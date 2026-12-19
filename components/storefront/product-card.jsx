"use client";

import Link from "next/link";
import { Star, Heart, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProductCardMedia } from "@/components/storefront/product-card-media";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useClientMounted } from "@/hooks/use-client-mounted";
import { CompareToggle } from "@/components/storefront/compare-toggle";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { trackInteraction } from "@/lib/analytics/track-client";
import { useCurrency } from "@/providers/currency-provider";

/**
 * @param {{
 *   product: {
 *     id: string;
 *     slug: string;
 *     name: string;
 *     price: number;
 *     comparePrice?: number | null;
 *     thumbnail?: string | null;
 *     images?: string | string[] | null;
 *     averageRating: number;
 *     totalReviews: number;
 *     sellerId?: string | null;
 *     seller?: { shopName?: string | null; shopSlug?: string | null } | null;
 *     type?: string;
 *   };
 *   layout?: "grid" | "list";
 *   compact?: boolean;
 * }} props
 */
export function ProductCard({ product, layout = "grid", compact = false }) {
  const isVariable = product.type === "variable";
  const { format: formatPrice } = useCurrency();
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const mounted = useClientMounted();
  const storeWishlisted = useWishlistStore((s) => s.has(product.id));
  const wishlisted = mounted && storeWishlisted;
  const sellerName = product.seller?.shopName || product.seller?.shopSlug || "Marketplace seller";
  const hasDiscount = product.comparePrice && product.comparePrice > product.price;
  const discount = hasDiscount
    ? Math.round((1 - product.price / product.comparePrice) * 100)
    : 0;

  function handleAdd(e) {
    e.preventDefault();
    if (isVariable) return;
    addItem({
      productId: product.id,
      variantId: null,
      name: product.name,
      price: product.price,
      quantity: 1,
      image: product.thumbnail || "/placeholder-product.svg",
      sellerId: product.sellerId,
    });
    toast.success("Added to cart");
    trackInteraction({
      eventType: "add_to_cart",
      productId: product.id,
      sellerId: product.sellerId ?? null,
      path: `/products/${product.slug}`,
    });
  }

  function handleWishlist(e) {
    e.preventDefault();
    e.stopPropagation();
    const next = !useWishlistStore.getState().has(product.id);
    toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      thumbnail: product.thumbnail || "/placeholder-product.svg",
      price: product.price,
    });
    toast.success(next ? "Saved to wishlist" : "Removed from wishlist");
    if (next) {
      trackInteraction({
        eventType: "wishlist_add",
        productId: product.id,
        sellerId: product.sellerId ?? null,
        path: `/products/${product.slug}`,
      });
    }
  }

  if (layout === "list") {
    return (
      <Card className="group overflow-hidden rounded-2xl border-market-line bg-white shadow-sm ring-1 ring-black/5 transition duration-300 hover:border-market-blue/30 hover:shadow-lg">
        <div className="flex flex-col gap-4 p-4 sm:flex-row">
          <div className="relative w-full shrink-0 overflow-hidden rounded-xl sm:w-40">
            <ProductCardMedia
              slug={product.slug}
              name={product.name}
              thumbnail={product.thumbnail}
              images={product.images}
              className="rounded-xl"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div>
              <p className="text-xs text-market-muted">{sellerName}</p>
              <Link href={`/products/${product.slug}`}>
                <h3 className="mt-1 text-lg font-bold leading-snug text-market-ink transition hover:text-market-blue">
                  {product.name}
                </h3>
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-display text-xl font-extrabold text-market-blue">
                  {formatPrice(product.price)}
                </span>
                {hasDiscount ? (
                  <span className="text-market-muted line-through">
                    {formatPrice(product.comparePrice)}
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs">
                <Star className="h-3.5 w-3.5 fill-market-amber text-market-amber" />
                <span className="font-semibold text-market-ink">
                  {product.averageRating?.toFixed(1) ?? "0.0"}
                </span>
                <span className="text-market-muted">({product.totalReviews})</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleWishlist}>
                <Heart className={cn("mr-1 h-4 w-4", wishlisted && "fill-current text-market-blue")} />
                {wishlisted ? "Saved" : "Wishlist"}
              </Button>
              <CompareToggle productId={product.id} productName={product.name} size="md" />
              {isVariable ? (
                <Button size="sm" className="bg-market-blue hover:bg-market-deep" asChild>
                  <Link href={`/products/${product.slug}`}>Choose options</Link>
                </Button>
              ) : (
                <Button size="sm" type="button" className="bg-market-blue hover:bg-market-deep" onClick={handleAdd}>
                  Add to cart
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex h-full flex-col overflow-hidden bg-white transition duration-300 hover:-translate-y-0.5 hover:border-market-blue/35 hover:shadow-[0_20px_40px_-30px_rgba(6,31,92,0.55)]",
        compact ? "rounded-xl border border-market-line" : "rounded-2xl border border-market-line"
      )}
    >
      <div className="relative">
        <ProductCardMedia
          slug={product.slug}
          name={product.name}
          thumbnail={product.thumbnail}
          images={product.images}
          className="aspect-square"
        />
        <Button
          type="button"
          size="icon"
          variant="secondary"
          className={cn(
            "absolute z-10 rounded-full border-0 bg-white/95 shadow-sm ring-1 ring-black/5 backdrop-blur-sm hover:bg-white",
            compact ? "right-1.5 top-1.5 h-7 w-7" : "right-2 top-2 h-8 w-8"
          )}
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart className={cn(compact ? "h-3 w-3" : "h-3.5 w-3.5", wishlisted ? "fill-current text-market-blue" : "text-market-ink")} />
        </Button>
        {hasDiscount ? (
          <span
            className={cn(
              "absolute z-10 rounded-full bg-market-amber font-extrabold text-market-ink shadow-sm",
              compact ? "left-1.5 top-1.5 px-1.5 py-px text-[8px]" : "left-2 top-2 px-2 py-0.5 text-[9px]"
            )}
          >
            -{discount}%
          </span>
        ) : null}
      </div>

      <div className={cn("flex flex-1 flex-col", compact ? "gap-0.5 px-2 pb-2 pt-1.5" : "gap-1 px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5")}>
        {!compact ? (
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-market-muted">
            {sellerName}
          </p>
        ) : null}
        <Link href={`/products/${product.slug}`} className="min-w-0">
          <h3
            className={cn(
              "line-clamp-2 font-bold leading-snug text-market-ink transition group-hover:text-market-blue",
              compact ? "text-[11px]" : "text-[13px]"
            )}
          >
            {product.name}
          </h3>
        </Link>

        <div className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-market-muted">
          <Star className="h-3 w-3 fill-market-amber text-market-amber" aria-hidden />
          <span className="text-market-ink">{(product.averageRating || 0).toFixed(1)}</span>
          <span className="truncate">({product.totalReviews || 0})</span>
        </div>

        <div className={cn("mt-auto flex items-end justify-between gap-1.5", compact ? "pt-1.5" : "pt-2")}>
          <div className="min-w-0">
            <p className="flex items-baseline gap-1">
              {compact ? null : (
                <span className="text-[9px] font-bold uppercase text-market-muted">USD</span>
              )}
              <span
                className={cn(
                  "font-display font-extrabold tabular-nums text-market-ink",
                  compact ? "text-[13px]" : "text-base"
                )}
              >
                {formatPrice(product.price)}
              </span>
            </p>
            {hasDiscount ? (
              <p className="text-[10px] font-medium text-market-muted line-through">
                {formatPrice(product.comparePrice)}
              </p>
            ) : null}
          </div>
          {isVariable ? (
            <Button
              size="icon"
              asChild
              className={cn(
                "shrink-0 rounded-full bg-market-ink text-white shadow-sm hover:bg-market-blue",
                compact ? "h-7 w-7" : "h-8 w-8"
              )}
            >
              <Link href={`/products/${product.slug}`} aria-label={`Choose options for ${product.name}`}>
                <ArrowUpRightIcon />
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              onClick={handleAdd}
              aria-label={`Add ${product.name} to cart`}
              className={cn(
                "shrink-0 rounded-full bg-market-blue text-white shadow-sm hover:bg-market-deep",
                compact ? "h-7 w-7" : "h-8 w-8"
              )}
            >
              <Plus className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M7 17 17 7M8 7h9v9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
