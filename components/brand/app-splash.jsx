"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { SITE_NAME } from "@/lib/brand";

const SPLASH_MS = 1400;
const TAGLINE_WORDS = ["Shop.", "Sell.", "Deliver."];

/**
 * Brand splash. Only the logo and a three-word tagline are shown; the tagline
 * blinks word by word and the whole panel gently breathes while the app boots.
 */
export function AppSplash() {
  const [visible, setVisible] = useState(true);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFade(true), SPLASH_MS - 220);
    const hideTimer = setTimeout(() => setVisible(false), SPLASH_MS);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-market-night transition-opacity duration-200 ${
        fade ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      aria-hidden={fade}
      role="status"
      aria-label={`${SITE_NAME} is loading`}
    >
      {/* Warm glow + dot texture give the navy panel depth without extra copy. */}
      <div
        className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-market-blue/40 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-[#c17b65]/25 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
        aria-hidden
      />

      <div className="animate-splash-breathe relative flex flex-col items-center px-6">
        <div className="rounded-[1.75rem] bg-white px-6 py-4 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)]">
          <BrandLogo href={null} size="xl" priority variant="splash" />
        </div>

        <p className="mt-8 flex items-baseline gap-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {TAGLINE_WORDS.map((word, index) => (
            <span
              key={word}
              className="animate-splash-word inline-block"
              style={{ animationDelay: `${index * 0.32}s` }}
            >
              {word}
            </span>
          ))}
        </p>

        <span
          className="mt-5 h-1 w-16 overflow-hidden rounded-full bg-white/15"
          aria-hidden
        >
          <span className="block h-full w-full origin-left animate-pulse rounded-full bg-market-amber" />
        </span>
      </div>
    </div>
  );
}
