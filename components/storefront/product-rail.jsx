"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Horizontal product rail with snap scrolling, edge fades, desktop arrows, a
 * scroll progress indicator, and optional gentle auto-advance that pauses
 * whenever the shopper hovers, focuses, or touches the rail.
 *
 * @param {{
 *   eyebrow?: React.ReactNode;
 *   title?: React.ReactNode;
 *   subtitle?: string;
 *   href?: string;
 *   actionLabel?: string;
 *   children: React.ReactNode;
 *   itemClassName?: string;
 *   className?: string;
 *   autoScroll?: boolean;
 *   autoScrollInterval?: number;
 *   showProgress?: boolean;
 *   fadeClassName?: string;
 *   contained?: boolean;
 * }} props
 */
export function ProductRail({
  eyebrow,
  title,
  subtitle,
  href,
  actionLabel = "View all",
  children,
  itemClassName,
  className,
  autoScroll = false,
  autoScrollInterval = 5200,
  showProgress = true,
  fadeClassName = "from-market-surface",
  contained = true,
}) {
  const scroller = useRef(null);
  const paused = useRef(false);
  const [edges, setEdges] = useState({ left: false, right: true });
  const [progress, setProgress] = useState(0);

  const update = useCallback(() => {
    const node = scroller.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    setEdges({
      left: node.scrollLeft > 4,
      right: node.scrollLeft < max - 4,
    });
    setProgress(max > 0 ? Math.min(1, Math.max(0, node.scrollLeft / max)) : 0);
  }, []);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    update();
    node.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(node);
    return () => {
      node.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, [update]);

  useEffect(() => {
    if (!autoScroll) return;
    const node = scroller.current;
    if (!node) return;

    const pause = () => {
      paused.current = true;
    };
    const resume = () => {
      paused.current = false;
    };

    node.addEventListener("pointerenter", pause);
    node.addEventListener("pointerleave", resume);
    node.addEventListener("focusin", pause);
    node.addEventListener("focusout", resume);
    node.addEventListener("touchstart", pause, { passive: true });
    node.addEventListener("touchend", resume, { passive: true });

    const timer = window.setInterval(() => {
      if (paused.current || document.visibilityState !== "visible") return;
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 0) return;
      const step = node.clientWidth * 0.82;
      const next = node.scrollLeft >= max - 8 ? 0 : Math.min(node.scrollLeft + step, max);
      node.scrollTo({ left: next, behavior: "smooth" });
    }, autoScrollInterval);

    return () => {
      window.clearInterval(timer);
      node.removeEventListener("pointerenter", pause);
      node.removeEventListener("pointerleave", resume);
      node.removeEventListener("focusin", pause);
      node.removeEventListener("focusout", resume);
      node.removeEventListener("touchstart", pause);
      node.removeEventListener("touchend", resume);
    };
  }, [autoScroll, autoScrollInterval]);

  function nudge(direction) {
    const node = scroller.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.82, behavior: "smooth" });
  }

  return (
    <section className={cn("py-8 md:py-10", className)}>
      <div className={cn(contained && "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8")}>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
                {eyebrow}
              </p>
            ) : null}
            {title ? (
              <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl md:text-[1.7rem]">
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-market-muted sm:text-sm">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => nudge(-1)}
                disabled={!edges.left}
                aria-label="Scroll products left"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-market-line bg-white text-market-ink transition hover:border-market-blue hover:bg-market-soft hover:text-market-blue disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => nudge(1)}
                disabled={!edges.right}
                aria-label="Scroll products right"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-market-line bg-white text-market-ink transition hover:border-market-blue hover:bg-market-soft hover:text-market-blue disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
            {href ? (
              <Link
                href={href}
                className="inline-flex items-center gap-1 rounded-full bg-market-soft px-3 py-2 text-xs font-bold text-market-blue transition hover:bg-market-blue hover:text-white sm:px-4"
              >
                {actionLabel}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="relative mt-5 sm:mt-6">
          <div
            ref={scroller}
            className="scrollbar-none flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 sm:gap-4"
            role="region"
            aria-label={typeof title === "string" ? title : "Product carousel"}
          >
            {Children.map(children, (child) => (
              <div className={cn("shrink-0 snap-start", itemClassName)}>{child}</div>
            ))}
          </div>
          <div
            className={cn(
              "pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r to-transparent transition-opacity duration-300",
              fadeClassName,
              edges.left ? "opacity-100" : "opacity-0"
            )}
            aria-hidden
          />
          <div
            className={cn(
              "pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l to-transparent transition-opacity duration-300",
              fadeClassName,
              edges.right ? "opacity-100" : "opacity-0"
            )}
            aria-hidden
          />
        </div>

        {showProgress ? (
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-market-line/70" aria-hidden>
            <div
              className="h-full rounded-full bg-market-blue transition-[width] duration-200"
              style={{ width: `${Math.max(10, progress * 100)}%` }}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
