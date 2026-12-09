import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/storefront/product-card";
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

export default async function ProductsPage({ searchParams }) {
  const p = parseProductListParams(searchParams || {});
  const where = mergeProductListFilters({}, p);
  const orderBy = productListOrderBy(p);

  const [total, rows, categories, brands] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (p.page - 1) * p.perPage,
      take: p.perPage,
      include: { seller: { select: { shopName: true, shopSlug: true } } },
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
  ]);

  const products = rows.map((row) => ({ ...row, images: parseStringArray(row.images) }));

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

  return (
    <div className="bg-market-surface">
      <StorefrontHeroBackdrop>
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-market-amber">Catalog</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          All products
        </h1>
        <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">
          {total} items from verified sellers on {SITE_NAME} — filter, compare, and checkout in one place.
        </p>
        <div className="mt-6 max-w-xl">
          <StorefrontSearchBar
            placeholder="Search for products, brands and more…"
            className="[&_input]:border-white/25 [&_input]:bg-white/95 [&_input]:text-market-ink"
          />
        </div>
      </StorefrontHeroBackdrop>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

      <div className="mt-6">
        <Suspense fallback={<div className="h-9" aria-hidden />}>
          <ProductListControls defaultSort="newest" />
        </Suspense>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <div className="lg:sticky lg:top-24">
          <ProductFiltersDrawer basePath="/products" categories={categories} brands={brands} q={q} />
        </div>
        <div>
          {products.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-market-line bg-white p-10 text-center text-sm font-medium text-market-muted">
              No products match your filters.
            </p>
          ) : (
            <div
              className={cn(
                p.view === "list" ? "flex flex-col gap-4" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
              )}
            >
              {products.map((prod) => (
                <ProductCard key={prod.id} product={prod} layout={p.view === "list" ? "list" : "grid"} />
              ))}
            </div>
          )}
          <ProductPagination page={p.page} perPage={p.perPage} total={total} basePath="/products" query={paginationQuery} />
        </div>
      </div>
      </div>
    </div>
  );
}
