import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductRail } from "@/components/storefront/product-rail";
import { HotItemsRail } from "@/components/storefront/hot-items-rail";
import { DealsMarquee } from "@/components/storefront/deals-marquee";
import { parseStringArray } from "@/lib/json";
import {
  mergeProductListFilters,
  parseProductListParams,
  productListOrderBy,
} from "@/lib/storefront-catalog";
import { ProductFiltersDrawer } from "@/components/storefront/product-filters-drawer";
import { ProductPagination } from "@/components/storefront/product-pagination";
import { ProductListControls } from "@/components/storefront/product-list-controls";
import { StorefrontSearchBar } from "@/components/storefront/storefront-search-bar";
import { StorefrontHeroBackdrop } from "@/components/storefront/storefront-hero-backdrop";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: "Products" };
}

const sellerSelect = { shopName: true, shopSlug: true };

export default async function ProductsPage({ searchParams }) {
  const p = parseProductListParams(searchParams || {});
  const visible = catalogProductVisibilityWhere();
  const where = mergeProductListFilters({}, p);
  const orderBy = productListOrderBy(p);

  const [total, rows, categories, brands, newArrivals, hotItems, hotDeals] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (p.page - 1) * p.perPage,
      take: p.perPage,
      include: { seller: { select: sellerSelect } },
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
    }),
    prisma.product.findMany({
      where: visible,
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { seller: { select: sellerSelect } },
    }),
    prisma.product.findMany({
      where: visible,
      orderBy: { totalSold: "desc" },
      take: 10,
      include: { seller: { select: sellerSelect } },
    }),
    prisma.product.findMany({
      where: { ...visible, comparePrice: { gt: 0 } },
      take: 24,
      include: { seller: { select: sellerSelect } },
    }),
  ]);

  const products = rows.map((row) => ({ ...row, images: parseStringArray(row.images) }));
  const arrivals = newArrivals.map((row) => ({ ...row, images: parseStringArray(row.images) }));
  const hot = hotItems.map((row) => ({ ...row, images: parseStringArray(row.images) }));
  const deals = hotDeals
    .map((row) => ({ ...row, images: parseStringArray(row.images) }))
    .filter((row) => row.comparePrice && row.comparePrice > row.price)
    .sort((a, b) => b.comparePrice / b.price - a.comparePrice / a.price)
    .slice(0, 10);

  const q = {
    category: p.categorySlug || undefined,
    brand: p.brandSlug || undefined,
    sort: p.sort !== "newest" ? p.sort : undefined,
    view: p.view === "list" ? "list" : undefined,
    minPrice: searchParams?.minPrice ? String(searchParams.minPrice) : undefined,
    maxPrice: searchParams?.maxPrice ? String(searchParams.maxPrice) : undefined,
    minRating: searchParams?.minRating ? String(searchParams.minRating) : undefined,
  };

  const paginationQuery = {
    category: q.category,
    brand: q.brand,
    sort: q.sort,
    view: q.view,
    minPrice: q.minPrice,
    maxPrice: q.maxPrice,
    minRating: q.minRating,
  };

  const isFiltered = Boolean(
    p.categorySlug || p.brandSlug || searchParams?.minPrice || searchParams?.maxPrice || searchParams?.minRating
  );

  return (
    <div className="bg-market-surface">
      <StorefrontHeroBackdrop>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-market-amber">Catalog</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          All products
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">
          {total} items from verified sellers on {SITE_NAME} — hot deals, new arrivals, and everyday finds.
        </p>
        <div className="mt-6 max-w-xl">
          <StorefrontSearchBar
            placeholder="Search for products, brands and more…"
            className="[&_input]:border-white/25 [&_input]:bg-white/95 [&_input]:text-market-ink"
          />
        </div>
      </StorefrontHeroBackdrop>

      {!isFiltered && arrivals.length > 0 ? (
        <ProductRail
          eyebrow="Just landed"
          title="New Arrivals"
          subtitle="Fresh listings from sellers across Liberia."
          href="/products?sort=newest"
          actionLabel="View all"
          autoScroll
          itemClassName="w-[132px] sm:w-[148px]"
          className="py-6 md:py-7"
        >
          {arrivals.map((product) => (
            <ProductCard key={product.id} product={product} compact />
          ))}
        </ProductRail>
      ) : null}

      {!isFiltered && deals.length > 0 ? (
        <DealsMarquee
          title="Hot Deals — Spinning Offers"
          eyebrow="Limited-time discounts"
          subtitle="Deals keep rotating — tap one to view the product and check out fast."
          href="/products?sort=sold"
          actionLabel="View all deals"
          products={deals}
          voucher="Extra savings at checkout"
        />
      ) : null}

      <div className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
              Browse everything
            </p>
            <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl">
              {isFiltered ? "Filtered results" : "Shop the catalogue"}
            </h2>
          </div>
          <Suspense fallback={<div className="h-9" aria-hidden />}>
            <ProductListControls defaultSort="newest" />
          </Suspense>
        </div>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[210px_minmax(0,1fr)_240px]">
          <aside className="order-2 lg:order-1 lg:sticky lg:top-24" aria-label="Filters">
            <ProductFiltersDrawer basePath="/products" categories={categories} brands={brands} q={q} />
          </aside>

          <main className="order-1 min-w-0 lg:order-2">
            {products.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-market-line bg-white p-10 text-center text-sm font-medium text-market-muted">
                No products match your filters.
              </p>
            ) : p.view === "list" ? (
              <div className="flex flex-col gap-3.5">
                {products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} layout="list" compact />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 xl:grid-cols-5 2xl:grid-cols-6">
                {products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} compact />
                ))}
              </div>
            )}
            <ProductPagination page={p.page} perPage={p.perPage} total={total} basePath="/products" query={paginationQuery} />
          </main>

          <aside className="order-3 lg:sticky lg:top-24" aria-label="Hot items">
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <h3 className="font-display text-sm font-extrabold tracking-tight text-market-ink">
                Hot Items
              </h3>
              <span className="inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide text-market-amberDeep">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-market-amber animate-pulse-dot" aria-hidden />
                Moving now
              </span>
            </div>
            <HotItemsRail products={hot} />
          </aside>
        </div>
      </div>
    </div>
  );
}
