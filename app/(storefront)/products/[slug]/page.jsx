import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { parseStringArray } from "@/lib/json";
import { auth } from "@/lib/auth";
import { ProductPurchaseBlock } from "@/components/storefront/product-purchase-block";
import { ProductDetailTabs } from "@/components/storefront/product-detail-tabs";
import { ProductReviewForm } from "@/components/storefront/product-review-form";
import { RecentlyViewedTracker } from "@/components/storefront/recently-viewed-tracker";
import { RecentlyViewedRail } from "@/components/storefront/recently-viewed-rail";
import { ProductRail } from "@/components/storefront/product-rail";
import { ProductCard } from "@/components/storefront/product-card";
import { catalogProductVisibilityWhere } from "@/lib/storefront-catalog";
import { totalVariantStock } from "@/lib/variant-options";

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const product = await prisma.product.findFirst({
    where: {
      slug: params.slug,
      isActive: true,
      AND: [
        { OR: [{ categoryId: null }, { category: { isActive: true } }] },
        { OR: [{ brandId: null }, { brand: { isActive: true } }] },
      ],
    },
    select: { name: true, shortDescription: true, metaTitle: true, metaDescription: true, price: true },
  });
  if (!product) return { title: "Not found" };
  return {
    title: product.metaTitle || product.name,
    description: product.metaDescription || product.shortDescription || undefined,
  };
}

export default async function ProductDetailPage({ params }) {
  const product = await prisma.product.findFirst({
    where: {
      slug: params.slug,
      isActive: true,
      AND: [
        { OR: [{ categoryId: null }, { category: { isActive: true } }] },
        { OR: [{ brandId: null }, { brand: { isActive: true } }] },
      ],
    },
    include: {
      seller: { select: { shopName: true, shopSlug: true, id: true } },
      category: { select: { name: true, slug: true } },
      brand: { select: { name: true, slug: true } },
      variants: { where: { isActive: true }, orderBy: { id: "asc" } },
    },
  });

  if (!product) notFound();

  const images = parseStringArray(product.images);
  const gallery = [...new Set([product.thumbnail, ...images].filter(Boolean))];

  const session = await auth();
  const customerId = session?.user?.role === "customer" ? session.user.id : null;

  const [reviews, related, hasOrdered, wishlistEntry] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id, isApproved: true },
      take: 24,
      orderBy: { createdAt: "desc" },
      include: { customer: { select: { name: true } } },
    }),
    prisma.product.findMany({
      where: {
        AND: [
          catalogProductVisibilityWhere(),
          { id: { not: product.id } },
          ...(product.categoryId ? [{ categoryId: product.categoryId }] : []),
        ],
      },
      take: 8,
      orderBy: { totalSold: "desc" },
      include: { seller: { select: { shopName: true, shopSlug: true } } },
    }),
    customerId
      ? prisma.orderItem.findFirst({
          where: {
            productId: product.id,
            order: { customerId, paymentStatus: { in: ["paid", "refunded"] } },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
    customerId
      ? prisma.wishlist.findUnique({
          where: { customerId_productId: { customerId, productId: product.id } },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  const reviewProps = reviews.map((r) => ({
    id: r.id,
    rating: r.rating,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    customerName: r.customer?.name || "Customer",
  }));

  const descriptionHtml = product.description || `<p>${product.shortDescription || ""}</p>`;

  const effectiveStock =
    product.type === "variable" && product.variants.length
      ? totalVariantStock(product.variants)
      : product.stockQuantity;

  const site = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: gallery.map((u) => (u.startsWith("http") ? u : `${site}${u}`)),
    description: product.shortDescription || product.name,
    sku: product.sku || undefined,
    brand: product.brand?.name ? { "@type": "Brand", name: product.brand.name } : undefined,
    offers: {
      "@type": "Offer",
      url: `${site}/products/${product.slug}`,
      priceCurrency: "USD",
      price: product.price,
      availability:
        effectiveStock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    aggregateRating:
      product.totalReviews > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: product.averageRating,
            reviewCount: product.totalReviews,
          }
        : undefined,
  };

  return (
    <div className="bg-market-surface text-market-ink">
      <div className="border-b border-market-line bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <nav
            className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-market-muted sm:text-xs"
            aria-label="Breadcrumb"
          >
            <Link href="/" className="rounded-md px-1 transition hover:text-market-blue">
              Home
            </Link>
            <span className="text-market-muted/50">/</span>
            <Link href="/products" className="rounded-md px-1 transition hover:text-market-blue">
              Products
            </Link>
            {product.category?.slug ? (
              <>
                <span className="text-market-muted/50">/</span>
                <Link
                  href={`/category/${product.category.slug}`}
                  className="rounded-md px-1 transition hover:text-market-blue"
                >
                  {product.category.name}
                </Link>
              </>
            ) : null}
            <span className="text-market-muted/50">/</span>
            <span className="truncate px-1 font-semibold text-market-ink">{product.name}</span>
          </nav>
        </div>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <RecentlyViewedTracker
          product={{
            id: product.id,
            slug: product.slug,
            name: product.name,
            thumbnail: product.thumbnail,
            price: product.price,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <ProductPurchaseBlock
          product={product}
          galleryImages={gallery}
          variants={product.variants}
          seller={product.seller}
          brand={product.brand}
          descriptionHtml={descriptionHtml}
          reviews={reviewProps}
          wishlistSaved={Boolean(wishlistEntry)}
          isLoggedIn={Boolean(customerId)}
          defaultEmail={session?.user?.email || ""}
        />

        <div className="mt-5">
          <ProductDetailTabs descriptionHtml={descriptionHtml} reviews={reviewProps} />
        </div>

        <div className="mt-5 rounded-2xl border border-market-line bg-white p-5 shadow-[0_20px_50px_-48px_rgba(6,31,92,0.55)] sm:p-6">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-market-ink">
            Write a review
          </h2>
          <p className="mt-1 text-xs text-market-muted">
            Share what you think — reviews from verified buyers help everyone shop better.
          </p>
          <div className="mt-4 max-w-2xl">
            <ProductReviewForm
              productId={product.id}
              isLoggedIn={Boolean(customerId)}
              canReview={Boolean(hasOrdered)}
            />
          </div>
        </div>

        {related.length > 0 ? (
          <ProductRail
            eyebrow="Recommended"
            title="You may also like"
            subtitle="Similar products from trusted sellers."
            href="/products"
            actionLabel="Browse all"
            autoScroll
            contained={false}
            itemClassName="w-[160px] sm:w-[184px] lg:w-[calc((100%-5rem)/5)]"
            fadeClassName="from-market-surface"
            className="mt-1"
          >
            {related.map((rp) => (
              <ProductCard
                key={rp.id}
                product={{ ...rp, images: parseStringArray(rp.images) }}
              />
            ))}
          </ProductRail>
        ) : null}

        <section className="mt-2 rounded-2xl border border-market-line bg-white p-5 sm:p-6">
          <RecentlyViewedRail excludeId={product.id} title="Recently viewed" />
        </section>
      </div>
    </div>
  );
}
