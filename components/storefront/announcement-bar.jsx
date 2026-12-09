"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Sparkles, X } from "lucide-react";

const DISMISS_KEY = "shoplib_announcement_dismissed";

/**
 * Slim campaign strip above the storefront header, matching the marketplace
 * design. Dismissals last for the browser session and never block navigation.
 */
export function AnnouncementBar() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") setVisible(false);
    } catch {
      /* storage unavailable — keep the banner */
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  if (!visible) return null;

  return (
    <div className="relative bg-gradient-to-r from-market-blue via-market-blue to-market-deep text-white">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-center gap-2 px-10 py-2 text-center text-[11px] font-semibold tracking-wide sm:text-xs">
        <Sparkles className="hidden h-3.5 w-3.5 shrink-0 text-market-amber sm:block" aria-hidden />
        <Link href="/products?sort=sold" className="group inline-flex items-center gap-1.5">
          <span>
            Mega Summer Sale is live — <span className="text-market-amber">up to 60% off</span>
          </span>
          <ChevronRight
            className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}
