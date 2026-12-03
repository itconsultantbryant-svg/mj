"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { resolveMediaUrl } from "@/lib/upload-url";
import { cn } from "@/lib/utils";

/**
 * Full-width campaign banner carousel. The artwork already contains the
 * campaign headline, so the slides stay clean and uncluttered.
 *
 * @param {{
 *   banners: { id: string; title: string; image: string; link: string | null }[];
 *   interval?: number;
 * }} props
 */
export function HeroBannerCarousel({ banners, interval = 6500 }) {
  const count = banners.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), interval);
    return () => clearInterval(timer);
  }, [count, interval, paused]);

  if (count === 0) return null;

  function go(dir) {
    setIndex((i) => (i + dir + count) % count);
  }

  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-primary/10 bg-white shadow-[0_24px_70px_-32px_rgba(0,33,97,0.5)] sm:rounded-3xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative aspect-[2.15/1] w-full sm:aspect-[2.6/1] lg:aspect-[3/1]">
        {banners.map((banner, i) => (
          <Link
            key={banner.id}
            href={banner.link || "/products"}
            aria-label={banner.title}
            aria-hidden={i !== index}
            tabIndex={i === index ? 0 : -1}
            className={cn(
              "absolute inset-0 block transition-opacity duration-700 ease-out",
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveMediaUrl(banner.image)}
              alt={banner.title}
              className="h-full w-full object-cover object-left"
              fetchPriority={i === 0 ? "high" : undefined}
            />
          </Link>
        ))}

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary opacity-0 shadow-md ring-1 ring-primary/10 transition hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 sm:left-4"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary opacity-0 shadow-md ring-1 ring-primary/10 transition hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 sm:right-4"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}

        {count > 1 ? (
          <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5 sm:bottom-4">
            {banners.map((banner, i) => (
              <button
                key={banner.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${banner.title}`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index
                    ? "w-6 bg-accent"
                    : "w-1.5 bg-primary/25 hover:bg-primary/40"
                )}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
