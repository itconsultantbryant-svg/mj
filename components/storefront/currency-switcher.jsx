"use client";

import { useCurrency } from "@/providers/currency-provider";
import { cn } from "@/lib/utils";

/**
 * USD (default) / LRD display-currency switcher. Prices remain USD
 * server-side; LRD display converts at the daily market rate.
 *
 * @param {{ className?: string; size?: "sm" | "md" }} props
 */
export function CurrencySwitcher({ className, size = "md" }) {
  const { currency, setCurrency, rate, stale } = useCurrency();

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-market-line bg-white p-0.5 shadow-sm",
        className
      )}
      role="group"
      aria-label="Display currency"
    >
      {(["USD", "LRD"]).map((code) => {
        const active = currency === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            onClick={() => setCurrency(code)}
            title={
              code === "LRD" && rate
                ? `1 USD ≈ LRD ${rate.toLocaleString("en-US", { maximumFractionDigits: 2 })}${stale ? " (last known rate)" : ""}`
                : code === "LRD"
                  ? "Prices shown in Liberian dollars at the daily rate"
                  : "Prices shown in US dollars"
            }
            className={cn(
              "rounded-full font-extrabold transition",
              size === "sm" ? "px-2 py-1 text-[10px]" : "px-2.5 py-1.5 text-[11px]",
              active
                ? "bg-market-blue text-white shadow-sm"
                : "text-market-muted hover:text-market-blue"
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
