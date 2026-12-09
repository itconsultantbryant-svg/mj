import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { resolveMediaUrl } from "@/lib/upload-url";

const TINTS = [
  "from-market-blue/85 to-market-deep",
  "from-[#0f766e]/85 to-[#064e3b]",
  "from-[#be185d]/80 to-[#7c2d12]",
  "from-[#b45309]/85 to-[#7c2d12]",
  "from-[#4338ca]/85 to-[#1e1b4b]",
  "from-[#0369a1]/85 to-[#082f49]",
];

/**
 * @param {{ categories: { id: string; name: string; slug: string; image?: string | null; _count?: { products?: number } }[] }} props
 */
export function CategoryTiles({ categories = [] }) {
  const tiles = categories.slice(0, 4);
  if (!tiles.length) return null;

  return (
    <section className="py-8 md:py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
              Browse by department
            </p>
            <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl md:text-[1.7rem]">
              Popular Categories
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-market-blue transition hover:text-market-deep sm:text-sm"
          >
            View all
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tiles.map((category, index) => {
            const count = category._count?.products ?? 0;
            return (
              <li key={category.id}>
                <Link
                  href={`/category/${category.slug}`}
                  className="group relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl border border-market-line bg-market-night p-4 text-white shadow-[0_18px_36px_-32px_rgba(6,31,92,0.85)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_44px_-30px_rgba(6,31,92,0.65)]"
                >
                  {category.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(category.image)}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${TINTS[index % TINTS.length]}`}
                      aria-hidden
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-market-night/85 via-market-night/15 to-transparent" aria-hidden />

                  <div className="relative">
                    <p className="font-display text-base font-extrabold leading-tight sm:text-lg">
                      {category.name}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-white/75 sm:text-[11px]">
                      <Package className="h-3 w-3" aria-hidden />
                      {count > 0 ? `${count.toLocaleString()} items` : "Explore products"}
                    </p>
                  </div>
                  <span className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition group-hover:bg-market-amber group-hover:text-market-ink">
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
