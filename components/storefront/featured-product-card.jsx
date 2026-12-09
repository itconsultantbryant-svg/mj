"use client";

import Link from "next/link";
import { Heart, Plus, Star } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useClientMounted } from "@/hooks/use-client-mounted";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { trackInteraction } from "@/lib/analytics/track-client";
import { getProductGalleryImages } from "@/lib/product-images";

/**
 * Wide featured card used inside the home-page rail: image on the left,
 * details and price on the right.
 *
 * @param {{ product: Record<string, any> }} props
 */
export function FeaturedProductCard({ product }) {
  const isVariable = product.type === "variable";
  const addItem = useCartStore((s) => s.addItem);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const mounted = useClientMounted();
  const storeWishlisted = useWishlistStore((s) => s.has(product.id));
  const wishlisted = mounted && storeWishlisted;

  const images = getProductGalleryImages({
    thumbnail: product.thumbnail,
    images: product.images,
  });
  const image = images[0] || product.thumbnail || "/placeholder-product.svg";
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
      image,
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
      thumbnail: image,
      price: product.price,
    });
    toast.success(next ? "Saved to wishlist" : "Removed from wishlist");
  }

  return (
    <article className="group relative flex h-full w-[286px] overflow-hidden rounded-2xl border border-market-line bg-white p-2.5 shadow-[0_16px_36px_-32px_rgba(6,31,92,0.55)] transition duration-300 hover:-translate-y-0.5 hover:border-market-blue/35 hover:shadow-[0_22px_44px_-30px_rgba(6,31,92,0.45)] sm:w-[320px]">
      <Link
        href={`/products/${product.slug}`}
        className="relative h-[104px] w-[94px] shrink-0 overflow-hidden rounded-xl bg-market-surface sm:h-28 sm:w-[104px]"
        aria-label={`View ${product.name}`}
      >
        <MediaImage
          src={image}
          alt={product.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        {hasDiscount ? (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-market-amber px-1.5 py-0.5 text-[9px] font-extrabold text-market-ink shadow-sm">
            -{discount}%
          </span>
        ) : null}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col pl-3">
        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-market-muted">
          {sellerName}
        </p>
        <Link href={`/products/${product.slug}`} className="min-w-0">
          <h3 className="mt-1 line-clamp-2 text-[13px] font-bold leading-snug text-market-ink transition group-hover:text-market-blue sm:text-sm">
            {product.name}
          </h3>
        </Link>

        <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-market-muted">
          <Star className="h-3 w-3 fill-market-amber text-market-amber" aria-hidden />
          <span className="text-market-ink">{(product.averageRating || 0).toFixed(1)}</span>
          <span>({(product.totalReviews || 0).toLocaleString()})</span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <p className="flex items-baseline gap-1">
              <span className="text-[9px] font-bold uppercase text-market-muted">USD</span>
              <span className="font-display text-lg font-extrabold tabular-nums text-market-ink">
                ${product.price.toFixed(2)}
              </span>
            </p>
            {hasDiscount ? (
              <p className="text-[10px] font-medium text-market-muted line-through">
                ${product.comparePrice.toFixed(2)}
              </p>
            ) : null}
          </div>

          {isVariable ? (
            <Link
              href={`/products/${product.slug}`}
              aria-label={`Choose options for ${product.name}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-market-ink text-white transition hover:bg-market-blue"
            >
              <Plus className="h-4 w-4 rotate-45" aria-hidden />
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              aria-label={`Add ${product.name} to cart`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-market-blue text-white transition hover:bg-market-deep"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleWishlist}
        aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
        className={cn(
          "absolute right-2 top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-market-ink shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:text-market-blue",
          wishlisted && "text-market-blue"
        )}
      >
        <Heart className={cn("h-3.5 w-3.5", wishlisted && "fill-current")} aria-hidden />
      </button>
    </article>
  );
}
