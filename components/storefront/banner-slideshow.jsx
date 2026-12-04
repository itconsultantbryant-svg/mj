"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { resolveMediaUrl } from "@/lib/upload-url";
import { cn } from "@/lib/utils";

/**
 * A single promotional container that rotates 2–3 banner artworks as its
 * background. The campaign headline is baked into each image, so the
 * container keeps the artwork at its native 3:1 proportion where possible.
 *
 * @param {{
 *   banners: { id: string; title: string; image: string; link: string | null }[];
 *   className?: string;
 *   interval?: number;
 *   badge?: string;
 *   showBadge?: boolean;
 *   priority?: boolean;
 * }} props
 */
export function BannerSlideshow({
  banners,
  className,
  interval = 6000,
  badge = "Shop collection",
  showBadge = true,
  priority = false,
}) {
  const count = banners.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), interval);
    return () => clearInterval(timer);
  }, [count, interval, paused]);

  if (count === 0) return null;

  const current = banners[index] || banners[0];

  return (
    <div
      className={cn(
        "group relative isolate overflow-hidden rounded-2xl border border-white/20 bg-[#00184A] shadow-xl ring-1 ring-white/10",
        className,
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Each artwork is rendered as the container background and cross-fades. */}
      {banners.map((banner, i) => (
        <div
          key={banner.id}
          aria-hidden="true"
          className={cn(
            "absolute inset-0 bg-cover bg-left bg-no-repeat transition-opacity duration-700 ease-out sm:bg-center",
            i === index ? "opacity-100" : "opacity-0",
          )}
          style={{
            backgroundImage: `url(${resolveMediaUrl(banner.image)})`,
            ...(priority && i === 0 ? { backgroundPosition: "left center" } : {}),
          }}
        />
      ))}

      {/* Soft legibility wash for the badge and dots. */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/40 via-transparent to-transparent" />

      <Link
        href={current.link || "/products"}
        aria-label={current.title}
        className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
      >
        <span className="sr-only">{current.title}</span>
      </Link>

      {showBadge ? (
        <span className="pointer-events-none absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 rounded-full bg-primary/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
          {badge}
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
        </span>
      ) : null}

      {count > 1 ? (
        <div className="absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-1.5">
          {banners.map((banner, i) => (
            <button
              key={banner.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${banner.title}`}
              aria-current={i === index ? "true" : undefined}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === index ? "w-6 bg-white" : "w-1.5 bg-white/45 hover:bg-white/75",
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
