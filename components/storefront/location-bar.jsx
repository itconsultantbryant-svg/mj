"use client";

import { useEffect, useState } from "react";
import { MapPin, ChevronDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "shoplib_delivery_location";
/** Delivery location is kept on this device only, then forgotten after 30 days. */
const LOCATION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Storefront location bar. Shoppers can set a delivery county manually; the
 * same backend fee records are used by the assistant checkout quote.
 */
export function LocationBar() {
  const [zones, setZones] = useState(null);
  const [location, setLocation] = useState({ county: "", city: "" });
  const [draftCounty, setDraftCounty] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const savedAt = Number(parsed?.savedAt || 0);
        const expired = !savedAt || Date.now() - savedAt > LOCATION_RETENTION_MS;
        if (expired) {
          window.localStorage.removeItem(STORAGE_KEY);
        } else if (parsed?.county) {
          setLocation({ county: parsed.county, city: parsed.city || "" });
          setDraftCounty(parsed.county);
        }
      }
    } catch {
      /* ignore invalid stored location */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (location.county) params.set("county", location.county);
    if (location.city) params.set("city", location.city);
    fetch(`/api/delivery/zones?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json.success) setZones(json.data);
      })
      .catch(() => {
        if (!cancelled) setZones(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [location.county, location.city]);

  function saveLocation() {
    const next = { county: draftCounty.trim(), city: "", savedAt: Date.now() };
    setLocation(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage may be disabled; location still applies for this visit */
    }
    setOpen(false);
  }

  function clearLocation() {
    setLocation({ county: "", city: "" });
    setDraftCounty("");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage may be disabled */
    }
    setOpen(false);
  }

  const selected = zones?.selected;
  const label = location.county
    ? `${location.city ? `${location.city}, ` : ""}${location.county}, Liberia`
    : "Delivering across Liberia";

  return (
    <div className="relative border-b border-white/10 bg-primary/95 text-primary-foreground">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-[11px] sm:px-6 lg:px-8">
        <MapPin className="h-3 w-3 text-accent" aria-hidden />
        <span className="font-medium">{label}</span>
        <span className="hidden text-primary-foreground/60 lg:inline" aria-hidden>
          ·
        </span>
        <span className="hidden font-medium lg:inline">{SITE_NAME} — buy and sell across Liberia</span>
        <span className="hidden text-primary-foreground/60 sm:inline" aria-hidden>
          ·
        </span>
        <span className="hidden text-primary-foreground/80 sm:inline">
          {selected?.available
            ? `Fees from $${Number(selected.minStandardFee || 0).toFixed(2)}`
            : "Delivery fee on arrival"}
        </span>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="ml-1 inline-flex items-center gap-0.5 rounded-full border border-white/20 px-2 py-0.5 text-[10px] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-expanded={open}
          aria-controls="delivery-location-panel"
        >
          Change
          <ChevronDown className={cn("h-3 w-3 transition", open && "rotate-180")} aria-hidden />
        </button>
      </div>

      {open && (
        <div
          id="delivery-location-panel"
          className="absolute left-1/2 top-full z-40 w-[min(calc(100vw-1.5rem),22rem)] -translate-x-1/2 rounded-b-2xl border border-border bg-card p-3 text-foreground shadow-xl"
        >
          <label htmlFor="delivery-county" className="text-[10px] font-semibold text-muted-foreground">
            Your county
          </label>
          <div className="mt-1 flex gap-2">
            <select
              id="delivery-county"
              value={draftCounty}
              onChange={(event) => setDraftCounty(event.target.value)}
              className="h-9 flex-1 rounded-lg border border-input bg-background px-2 text-xs"
            >
              <option value="">All Liberia</option>
              {(zones?.counties || []).map((county) => (
                <option key={county} value={county}>
                  {county}
                </option>
              ))}
              {draftCounty && !(zones?.counties || []).includes(draftCounty) && (
                <option value={draftCounty}>{draftCounty}</option>
              )}
            </select>
            <Button
              type="button"
              size="sm"
              className="bg-primary text-primary-foreground text-xs"
              onClick={saveLocation}
              disabled={loading}
            >
              <Check className="mr-1 h-3 w-3" aria-hidden /> Save
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
            {loading
              ? "Checking approved delivery providers…"
              : selected?.note || "Delivery fees are confirmed from provider records."}
          </p>
          {selected?.available && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Standard from ${Number(selected.minStandardFee || 0).toFixed(2)} · Express from $
              {Number(selected.minExpressFee || 0).toFixed(2)}
            </p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[10px] text-muted-foreground">Saved on this device only, for 30 days.</p>
            {location.county && (
              <button
                type="button"
                onClick={clearLocation}
                className="text-[10px] font-medium text-primary underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear location
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
