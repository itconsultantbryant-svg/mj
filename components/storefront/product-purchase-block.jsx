"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductImageGallery } from "@/components/storefront/product-image-gallery";
import { WishlistButton } from "@/components/storefront/wishlist-button";
import { CompareToggle } from "@/components/storefront/compare-toggle";
import { BackInStockForm } from "@/components/storefront/back-in-stock-form";
import { useCartStore } from "@/store/cart-store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { trackInteraction } from "@/lib/analytics/track-client";
import { ArrowRight, RotateCcw, ShieldCheck, Star, Store, Truck } from "lucide-react";
import {
  parseVariantOptions,
  groupVariantAttributes,
  findVariantBySelection,
  variantLabel,
  totalVariantStock,
} from "@/lib/variant-options";

/**
 * @param {{
 *   product: {
 *     id: string;
 *     name: string;
 *     slug: string;
 *     price: number;
 *     comparePrice?: number | null;
 *     thumbnail?: string | null;
 *     sellerId?: string | null;
 *     stockQuantity: number;
 *     minPurchaseQty?: number;
 *     maxPurchaseQty?: number | null;
 *     type?: string;
 *     lowStockThreshold?: number;
 *     averageRating?: number;
 *     totalReviews?: number;
 *     totalSold?: number;
 *     category?: { name?: string | null; slug?: string | null } | null;
 *   };
 *   galleryImages: string[];
 *   variants?: { id: string; sku?: string | null; options: string; price: number; comparePrice?: number | null; stock: number; image?: string | null; isActive: boolean }[];
 *   seller?: { shopName?: string | null; shopSlug?: string | null } | null;
 *   brand?: { name?: string | null; slug?: string | null } | null;
 *   descriptionHtml: string;
 *   reviews: { id: string; rating: number; title?: string | null; body?: string | null; createdAt: string; customerName: string }[];
 *   wishlistSaved: boolean;
 *   isLoggedIn: boolean;
 *   defaultEmail?: string;
 * }} props
 */
export function ProductPurchaseBlock({
  product,
  galleryImages,
  variants = [],
  seller,
  brand,
  wishlistSaved,
  isLoggedIn,
  defaultEmail = "",
}) {
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const hasVariants = product.type === "variable" && variants.length > 0;
  const activeVariants = useMemo(
    () => variants.filter((v) => v.isActive !== false),
    [variants]
  );
  const inStockVariants = useMemo(
    () => activeVariants.filter((v) => v.stock > 0),
    [activeVariants]
  );

  const attributeGroups = useMemo(
    () => groupVariantAttributes(activeVariants),
    [activeVariants]
  );
  const attributeKeys = Object.keys(attributeGroups);

  const [selection, setSelection] = useState(() => {
    const first = inStockVariants[0] || activeVariants[0];
    return first ? parseVariantOptions(first.options) : {};
  });

  const selected = useMemo(() => {
    if (!hasVariants) return null;
    const match = findVariantBySelection(activeVariants, selection);
    if (match) return match;
    return inStockVariants[0] || activeVariants[0] || null;
  }, [hasVariants, activeVariants, inStockVariants, selection]);

  const minQ = Math.max(1, product.minPurchaseQty ?? 1);
  const stockCap = hasVariants ? (selected?.stock ?? 0) : product.stockQuantity;
  const totalStock = hasVariants ? totalVariantStock(activeVariants) : product.stockQuantity;
  const outOfStock = hasVariants ? inStockVariants.length === 0 : product.stockQuantity <= 0;

  const maxCap = product.maxPurchaseQty != null ? Math.max(minQ, product.maxPurchaseQty) : null;
  const maxQ = maxCap != null ? Math.min(maxCap, stockCap) : stockCap;
  const price = hasVariants ? (selected?.price ?? product.price) : product.price;
  const comparePrice = hasVariants
    ? (selected?.comparePrice ?? product.comparePrice)
    : product.comparePrice;
  const hasDiscount = comparePrice && comparePrice > price;
  const discount = hasDiscount ? Math.round((1 - price / comparePrice) * 100) : 0;

  const [qty, setQty] = useState(minQ);
  const [galleryIdx, setGalleryIdx] = useState(0);

  const displayImages = useMemo(() => {
    const base = [...galleryImages];
    if (selected?.image && !base.includes(selected.image)) {
      return [selected.image, ...base];
    }
    return base.length ? base : ["/placeholder-product.svg"];
  }, [galleryImages, selected?.image]);

  useEffect(() => {
    if (selected?.image) {
      const i = displayImages.indexOf(selected.image);
      if (i >= 0) setGalleryIdx(i);
    }
  }, [selected?.image, displayImages]);

  useEffect(() => {
    trackInteraction({
      eventType: "view_product",
      productId: product.id,
      sellerId: product.sellerId ?? null,
      path: `/products/${product.slug}`,
    });
  }, [product.id, product.slug, product.sellerId]);

  function clampQty(n) {
    if (!Number.isFinite(n) || n < minQ) return minQ;
    if (maxQ > 0 && n > maxQ) return maxQ;
    return Math.floor(n);
  }

  function selectAttribute(key, value) {
    setSelection((prev) => ({ ...prev, [key]: value }));
    setQty(minQ);
  }

  function linePayload() {
    const q = clampQty(qty);
    if (hasVariants && selected) {
      return {
        productId: product.id,
        variantId: selected.id,
        name: `${product.name} (${variantLabel(selected)})`,
        price: selected.price,
        quantity: q,
        image: selected.image || product.thumbnail,
        sellerId: product.sellerId,
      };
    }
    return {
      productId: product.id,
      variantId: null,
      name: product.name,
      price: product.price,
      quantity: q,
      image: product.thumbnail,
      sellerId: product.sellerId,
    };
  }

  function addToCart() {
    if (outOfStock) return;
    addItem(linePayload());
    toast.success("Added to cart");
    trackInteraction({
      eventType: "add_to_cart",
      productId: product.id,
      sellerId: product.sellerId ?? null,
      path: `/products/${product.slug}`,
    });
  }

  function buyNow() {
    if (outOfStock) return;
    addItem(linePayload());
    trackInteraction({
      eventType: "add_to_cart",
      productId: product.id,
      sellerId: product.sellerId ?? null,
      path: `/products/${product.slug}`,
    });
    router.push("/checkout");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.94fr)] lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="overflow-hidden rounded-2xl border border-market-line bg-white p-2.5 shadow-[0_24px_60px_-46px_rgba(6,31,92,0.6)]">
          <ProductImageGallery
            images={displayImages}
            productName={product.name}
            activeIndex={galleryIdx}
            onIndexChange={setGalleryIdx}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { Icon: Truck, label: "Fast delivery" },
            { Icon: RotateCcw, label: "Easy returns" },
            { Icon: ShieldCheck, label: "Secure pay" },
          ].map(({ Icon, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-1 rounded-xl border border-market-line bg-white px-2 py-2.5 text-center text-[10px] font-semibold text-market-muted"
            >
              <Icon className="h-4 w-4 text-market-blue" aria-hidden />
              {label}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-market-line bg-white p-5 shadow-[0_24px_60px_-48px_rgba(6,31,92,0.6)] sm:p-6 lg:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-market-soft px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-market-blue">
            <Store className="h-3.5 w-3.5" aria-hidden />
            {seller?.shopName || "Marketplace seller"}
          </p>
          <div className="flex items-center gap-1.5">
            <WishlistButton productId={product.id} initiallySaved={wishlistSaved} isLoggedIn={isLoggedIn} />
            <CompareToggle productId={product.id} productName={product.name} size="md" />
          </div>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight text-market-ink sm:text-3xl">
          {product.name}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-market-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-market-ink">
            <Star className="h-3.5 w-3.5 fill-market-amber text-market-amber" aria-hidden />
            {(product.averageRating || 0).toFixed(1)}
            <span className="font-normal text-market-muted">({product.totalReviews || 0} reviews)</span>
          </span>
          {product.totalSold ? <span>{product.totalSold.toLocaleString()} sold</span> : null}
          {brand?.name ? (
            <span>
              Brand:{" "}
              {brand.slug ? (
                <Link
                  href={`/products?brand=${encodeURIComponent(brand.slug)}`}
                  className="font-semibold text-market-blue hover:underline"
                >
                  {brand.name}
                </Link>
              ) : (
                brand.name
              )}
            </span>
          ) : null}
          {product.category?.slug ? (
            <Link
              href={`/category/${product.category.slug}`}
              className="font-semibold text-market-blue hover:underline"
            >
              {product.category.name}
            </Link>
          ) : null}
        </div>

        <div className="mt-4 rounded-2xl border border-market-line bg-gradient-to-br from-market-soft to-white px-4 py-3.5">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-3xl font-extrabold tracking-tight text-market-ink sm:text-4xl">
              ${price.toFixed(2)}
            </span>
            {hasDiscount ? (
              <span className="text-base font-medium text-market-muted line-through">
                ${comparePrice.toFixed(2)}
              </span>
            ) : null}
            {hasDiscount ? (
              <span className="rounded-full bg-market-amber px-2.5 py-0.5 text-[10px] font-extrabold text-market-ink">
                Save {discount}%
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] font-medium text-market-muted">
            Price in USD · secure payment at checkout
          </p>
        </div>

        <p className="mt-3 text-sm">
          {!outOfStock ? (
            <span className="inline-flex items-center gap-2 font-semibold text-emerald-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
              In stock
              {hasVariants && selected
                ? ` · ${selected.stock} for selected option`
                : ` · ${totalStock} available`}
              {!hasVariants &&
              product.lowStockThreshold > 0 &&
              product.stockQuantity <= product.lowStockThreshold ? (
                <span className="font-medium text-market-amberDeep">· Low stock</span>
              ) : null}
            </span>
          ) : (
            <span className="font-semibold text-destructive">Out of stock</span>
          )}
        </p>

        {seller?.shopSlug ? (
          <p className="mt-2">
            <Link
              href={`/shop/${seller.shopSlug}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-market-blue hover:underline"
            >
              Visit seller store
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </p>
        ) : null}

        <div className="mt-5 space-y-4">
          {hasVariants && attributeKeys.length > 0 ? (
            <div className="space-y-3.5">
              {attributeKeys.map((key) => (
                <div key={key} className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-market-muted">{key}</p>
                  <div className="flex flex-wrap gap-2">
                    {attributeGroups[key].map((val) => {
                      const testSel = { ...selection, [key]: val };
                      const match = findVariantBySelection(activeVariants, testSel);
                      const available = match && match.stock > 0;
                      const isSelected = selection[key] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          disabled={!match}
                          onClick={() => selectAttribute(key, val)}
                          className={cn(
                            "min-h-9 rounded-full border px-3.5 py-1.5 text-xs font-bold transition duration-200",
                            isSelected
                              ? "border-market-blue bg-market-blue text-white"
                              : available
                                ? "border-market-line bg-white text-market-ink hover:border-market-blue/50"
                                : "border-market-line bg-market-surface text-market-muted line-through opacity-70"
                          )}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-24 space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wide text-market-muted" htmlFor="qty">
                Quantity
              </label>
              <Input
                id="qty"
                type="number"
                min={minQ}
                max={maxQ > 0 ? maxQ : undefined}
                value={qty}
                onChange={(e) => setQty(clampQty(Number(e.target.value)))}
                disabled={outOfStock}
                className="h-11 rounded-xl border-market-line"
              />
            </div>

            <Button
              size="lg"
              disabled={outOfStock}
              type="button"
              onClick={addToCart}
              className="min-h-11 flex-1 rounded-full bg-market-blue px-5 font-bold text-white shadow-[0_16px_30px_-18px_rgba(11,63,191,0.9)] hover:bg-market-deep sm:flex-none sm:px-7"
            >
              Add to cart · ${price.toFixed(2)}
            </Button>
            <Button
              size="lg"
              type="button"
              disabled={outOfStock}
              onClick={buyNow}
              variant="outline"
              className="min-h-11 rounded-full border-market-ink/20 bg-white px-5 font-bold text-market-ink hover:border-market-blue hover:text-market-blue"
            >
              Buy now
            </Button>
          </div>
        </div>

        {outOfStock ? (
          <div className="mt-4">
            <BackInStockForm productId={product.id} defaultEmail={defaultEmail} />
          </div>
        ) : null}

        <ul className="mt-5 grid gap-2 rounded-2xl border border-market-line bg-market-surface p-3 text-xs sm:grid-cols-3">
          <li className="flex items-center gap-2 font-medium text-market-ink/70">
            <Truck className="h-4 w-4 shrink-0 text-market-blue" aria-hidden />
            Delivery to your door
          </li>
          <li className="flex items-center gap-2 font-medium text-market-ink/70">
            <ShieldCheck className="h-4 w-4 shrink-0 text-market-blue" aria-hidden />
            Protected checkout
          </li>
          <li className="flex items-center gap-2 font-medium text-market-ink/70">
            <RotateCcw className="h-4 w-4 shrink-0 text-market-blue" aria-hidden />
            Easy returns
          </li>
        </ul>
      </div>
    </div>
  );
}
