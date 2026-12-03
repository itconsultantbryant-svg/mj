"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { BACKGROUND_IMAGES, SITE_NAME, SITE_TAGLINE } from "@/lib/brand";

const SPLASH_MS = 1000;

export function AppSplash() {
  const [visible, setVisible] = useState(true);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFade(true), SPLASH_MS - 200);
    const hideTimer = setTimeout(() => setVisible(false), SPLASH_MS);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white transition-opacity duration-200 ${
        fade ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      aria-hidden={fade}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: `url(${BACKGROUND_IMAGES.brandPattern})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
        aria-hidden
      />
      <div className="relative flex flex-col items-center">
        <BrandLogo href={null} size="xl" priority variant="splash" />
        <p className="mt-4 max-w-xs text-center text-sm font-medium text-muted-foreground">{SITE_TAGLINE}</p>
        <div className="mt-6 h-1 w-24 overflow-hidden rounded-full bg-primary/10">
          <div className="h-full w-full origin-left animate-pulse rounded-full bg-accent" />
        </div>
        <p className="sr-only">{SITE_NAME}</p>
      </div>
    </div>
  );
}
