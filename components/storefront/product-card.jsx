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
 * }} props
 */
export function ProductCard({ product, layout = "grid" }) {
  const isVariable = product.type === "variable";
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const mounted = useClientMounted();
  const storeWishlisted = useWishlistStore((s) => s.has(product.id));
  const wishlisted = mounted && storeWishlisted;
  const sellerName = product.seller?.shopName || product.seller?.shopSlug || "Marketplace seller";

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
      <Card className="group overflow-hidden rounded-2xl border-border/80 shadow-sm ring-1 ring-black/5 transition duration-300 hover:border-primary/30 hover:shadow-lg">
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
              <p className="text-xs text-muted-foreground">{sellerName}</p>
              <Link href={`/products/${product.slug}`}>
                <h3 className="mt-1 text-lg font-semibold leading-snug transition hover:text-primary">{product.name}</h3>
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-xl font-bold text-primary">${product.price.toFixed(2)}</span>
                {product.comparePrice && product.comparePrice > product.price ? (
                  <span className="text-muted-foreground line-through">${product.comparePrice.toFixed(2)}</span>
                ) : null}
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs text-amber-600">
                <Star className="h-3.5 w-3.5 fill-current" />
                <span>{product.averageRating?.toFixed(1) ?? "0.0"}</span>
                <span className="text-muted-foreground">({product.totalReviews})</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleWishlist}>
                <Heart className={cn("mr-1 h-4 w-4", wishlisted && "fill-current text-red-500")} />
                {wishlisted ? "Saved" : "Wishlist"}
              </Button>
              <CompareToggle productId={product.id} productName={product.name} size="md" />
              {isVariable ? (
                <Button size="sm" asChild>
                  <Link href={`/products/${product.slug}`}>Choose options</Link>
                </Button>
              ) : (
                <Button size="sm" type="button" onClick={handleAdd}>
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
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#efe4dc] bg-white transition duration-300 hover:-translate-y-0.5 hover:border-[#c30b1d]/30 hover:shadow-[0_18px_40px_-28px_rgba(15,21,42,0.45)]">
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
          className="absolute right-2.5 top-2.5 z-10 h-9 w-9 rounded-full border-0 bg-white/95 shadow-sm ring-1 ring-black/5 backdrop-blur-sm hover:bg-white"
          onClick={handleWishlist}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart className={cn("h-4 w-4", wishlisted ? "fill-current text-[#c30b1d]" : "text-[#0f152a]")} />
        </Button>
        {product.comparePrice && product.comparePrice > product.price ? (
          <span className="absolute left-2.5 top-2.5 z-10 rounded-full bg-[#c30b1d] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            Sale
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        <Link href={`/products/${product.slug}`} className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#0f152a] transition group-hover:text-[#c30b1d]">
            {product.name}
          </h3>
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <p className="flex items-baseline gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0f152a]/45">USD</span>
              <span className="text-base font-bold tabular-nums text-[#0f152a]">
                {product.price.toFixed(2)}
              </span>
            </p>
            {product.comparePrice && product.comparePrice > product.price ? (
              <p className="text-[11px] text-[#0f152a]/45 line-through">
                ${product.comparePrice.toFixed(2)}
              </p>
            ) : null}
          </div>
          {isVariable ? (
            <Button
              size="icon"
              asChild
              className="h-9 w-9 shrink-0 rounded-full bg-[#0f152a] text-white shadow-sm hover:bg-[#c30b1d]"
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
              className="h-9 w-9 shrink-0 rounded-full bg-[#0f152a] text-white shadow-sm hover:bg-[#c30b1d]"
            >
              <Plus className="h-4 w-4" aria-hidden />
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
