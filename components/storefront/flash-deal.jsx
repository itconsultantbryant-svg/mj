"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Timer } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { getProductGalleryImages } from "@/lib/product-images";

function splitRemaining(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: total <= 0,
  };
}

/**
 * Live flash-deal band with a real countdown to the promotion end time.
 *
 * @param {{
 *   deal: {
 *     id: string;
 *     title?: string | null;
 *     endsAt: string;
 *     discount?: number | null;
 *     discountType?: string | null;
 *     product: Record<string, any>;
 *   } | null;
 * }} props
 */
export function FlashDeal({ deal }) {
  const target = useMemo(() => (deal ? new Date(deal.endsAt).getTime() : 0), [deal]);
  const [mounted, setMounted] = useState(false);
  const [remaining, setRemaining] = useState(() => splitRemaining(0));

  useEffect(() => {
    setMounted(true);
    const tick = () => setRemaining(splitRemaining(target - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  if (!deal?.product) return null;

  const product = deal.product;
  const images = getProductGalleryImages({
    thumbnail: product.thumbnail,
    images: product.images,
  });
  const image = images[0] || product.thumbnail || "/placeholder-product.svg";

  const price = Number(product.price) || 0;
  const comparePrice =
    product.comparePrice && product.comparePrice > price ? product.comparePrice : null;
  const percentOff =
    comparePrice && comparePrice > 0
      ? Math.round((1 - price / comparePrice) * 100)
      : Number(deal.discount) > 0
        ? Math.round(Number(deal.discount))
        : 0;
  const original =
    comparePrice ||
    (deal.discountType === "percentage" && Number(deal.discount) > 0
      ? price / (1 - Number(deal.discount) / 100)
      : null);

  const units = [
    { label: "Days", value: mounted ? remaining.days : 0 },
    { label: "Hrs", value: mounted ? remaining.hours : 0 },
    { label: "Mins", value: mounted ? remaining.minutes : 0 },
    { label: "Secs", value: mounted ? remaining.seconds : 0 },
  ];

  return (
    <section id="deals" className="scroll-mt-24 py-6 md:py-8">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-market-blue via-market-blue to-market-night p-5 text-white shadow-[0_30px_60px_-40px_rgba(6,31,92,0.9)] sm:p-7 lg:p-8">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-market-amber/20 blur-3xl" aria-hidden />

          <div className="relative grid items-center gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-market-amber px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-market-ink">
                <Flame className="h-3.5 w-3.5" aria-hidden />
                {deal.title || "Flash Deal"}
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                Limited Time Offer
              </h2>
              <p className="mt-1 text-sm font-medium text-white/75">{product.name}</p>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wide text-white/55">
                    Special Price
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">
                      ${price.toFixed(2)}
                    </span>
                    {original ? (
                      <span className="text-sm font-medium text-white/55 line-through">
                        ${original.toFixed(2)}
                      </span>
                    ) : null}
                    {percentOff > 0 ? (
                      <span className="rounded-full bg-market-amber px-2 py-0.5 text-[10px] font-extrabold text-market-ink">
                        -{percentOff}%
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-market-amber" aria-hidden />
                  <div className="flex items-center gap-1.5">
                    {units.map((unit) => (
                      <div
                        key={unit.label}
                        className="flex min-w-[2.5rem] flex-col items-center rounded-lg bg-white/10 px-1.5 py-1 backdrop-blur-sm"
                      >
                        <span className="font-display text-base font-extrabold tabular-nums leading-none">
                          {String(unit.value).padStart(2, "0")}
                        </span>
                        <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wide text-white/60">
                          {unit.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <Link
                  href={`/products/${product.slug}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-5 text-xs font-extrabold text-market-blue transition hover:bg-market-amber hover:text-market-ink"
                >
                  Shop the Deal
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[300px] lg:ml-auto">
              <div className="absolute inset-0 rounded-[1.5rem] bg-white/10 blur-xl" aria-hidden />
              <Link
                href={`/products/${product.slug}`}
                className="relative block aspect-[4/3] overflow-hidden rounded-[1.5rem] border border-white/20 bg-white/10"
              >
                <MediaImage
                  src={image}
                  alt={product.name}
                  className="h-full w-full object-cover transition duration-500 hover:scale-105"
                />
              </Link>
              {percentOff > 0 ? (
                <span className="absolute -right-1 -top-2 flex h-14 w-14 rotate-6 items-center justify-center rounded-full bg-market-amber text-center font-display text-sm font-extrabold text-market-ink shadow-lg">
                  -{percentOff}%
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
