"use client";

import { Landmark } from "lucide-react";
import { useCurrency } from "@/providers/currency-provider";

/**
 * "1 USD ≈ LRD x" indicator fed by the daily exchange-rate job.
 */
export function RateIndicator({ className = "" }) {
  const { rate, stale, currency } = useCurrency();
  if (!rate || currency !== "LRD") return null;
  return (
    <p className={`inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground ${className}`}>
      <Landmark className="h-3 w-3" aria-hidden />
      1 USD ≈ LRD {rate.toLocaleString("en-US", { maximumFractionDigits: 2 })}
      {stale ? " · last known rate" : " · today's rate"}
    </p>
  );
}
