import Link from "next/link";
import {
  Dumbbell,
  LayoutGrid,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Tag,
} from "lucide-react";

const ICONS = [
  { test: /fashion|cloth|apparel|shoe/, Icon: Shirt },
  { test: /electronic|phone|tech|computer|audio/, Icon: Smartphone },
  { test: /beauty|health|cosmetic|care/, Icon: Sparkles },
  { test: /home|kitchen|furniture|decor/, Icon: Sofa },
  { test: /grocery|food|market/, Icon: ShoppingBasket },
  { test: /sport|fitness|outdoor/, Icon: Dumbbell },
];

/**
 * @param {{ categories: { id: string; name: string; slug: string }[] }} props
 */
export function CategoryStrip({ categories = [] }) {
  return (
    <nav
      aria-label="Shop categories"
      className="border-b border-market-line bg-white"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="scrollbar-none flex items-center gap-2 overflow-x-auto py-3">
          {categories.map((category, index) => {
            const match = ICONS.find((entry) => entry.test.test(category.slug.toLowerCase()));
            const Icon = match?.Icon || Tag;
            const active = index === 0;
            return (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className={
                  active
                    ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-market-blue px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-market-deep"
                    : "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-market-line bg-white px-3.5 py-1.5 text-xs font-semibold text-market-ink/70 transition hover:border-market-blue hover:text-market-blue"
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {category.name}
              </Link>
            );
          })}
          <Link
            href="/products"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-market-line bg-market-surface px-3.5 py-1.5 text-xs font-semibold text-market-ink/70 transition hover:border-market-blue hover:text-market-blue"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
            All
          </Link>
        </div>
      </div>
    </nav>
  );
}
