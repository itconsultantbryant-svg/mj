"use client";

import { useEffect, useState } from "react";
import { MapPin, ChevronDown, Check, LocateFixed, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { useDeliveryLocation } from "@/hooks/use-delivery-location";
import { LIBERIA_COUNTIES, citiesForCounty } from "@/lib/liberia-locations";

/**
 * Storefront location bar. The shopper's location is detected from their IP
 * and refined with exact browser geolocation, then saved on this device for
 * 30 days. Checkout reads the same record to auto-fill and auto-select a
 * delivery provider; the shopper can always override it here or at checkout.
 */
export function LocationBar() {
  const { location, ready, detecting, setLocation, refresh, refineWithGps } =
    useDeliveryLocation();
  const [zones, setZones] = useState(null);
  const [draftCounty, setDraftCounty] = useState("");
  const [draftCity, setDraftCity] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraftCounty(location.county || "");
    setDraftCity(location.city || "");
  }, [open, location.county, location.city]);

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

  const countyOptions = Array.from(
    new Set([
      ...(zones?.counties || []),
      ...LIBERIA_COUNTIES.map((entry) => entry.county),
      ...(draftCounty ? [draftCounty] : []),
    ]),
  ).sort();

  const cityOptions = Array.from(
    new Set([
      ...citiesForCounty(draftCounty),
      ...(draftCity ? [draftCity] : []),
    ]),
  );

  function saveLocation() {
    const courier = zones?.selected;
    setLocation({
      county: draftCounty.trim(),
      city: draftCity.trim(),
      area: "",
      country: "Liberia",
      lat: location.lat,
      lng: location.lng,
      source: "manual",
      coverage: courier?.available ? courier : null,
    });
    setOpen(false);
  }

  function useExactLocation() {
    refineWithGps();
    refresh();
  }

  const selected = zones?.selected;
  const label = location.county
    ? `${location.city ? `${location.city}, ` : ""}${location.county}, Liberia`
    : "Detecting your location…";
  const sourceNote =
    location.source === "gps"
      ? "Exact location"
      : location.source === "ip"
        ? "Approximate location"
        : location.source === "manual"
          ? "Selected by you"
          : "Liberia";

  return (
    <div className="relative z-50 border-b border-market-line bg-white/95 text-market-ink">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-1.5 text-[11px] sm:px-6 lg:px-8">
        <MapPin className="h-3 w-3 shrink-0 text-market-amber" aria-hidden />
        <span className="truncate font-semibold">
          {ready || location.county ? label : "Detecting your location…"}
        </span>
        <span className="hidden text-market-ink/30 lg:inline" aria-hidden>
          ·
        </span>
        <span className="hidden font-medium text-market-ink/55 lg:inline">{SITE_NAME} — buy and sell across Liberia</span>
        <span className="hidden text-market-ink/30 sm:inline" aria-hidden>
          ·
        </span>
        <span className="hidden text-market-ink/60 sm:inline">
          {detecting
            ? "Finding your location…"
            : selected?.available
              ? `Delivery from $${Number(selected.minStandardFee || 0).toFixed(2)}`
              : location.county
                ? "Delivery fee on arrival"
                : "Delivering across Liberia"}
        </span>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="ml-1 inline-flex shrink-0 items-center gap-0.5 rounded-full border border-market-line bg-market-surface px-2 py-0.5 text-[10px] font-semibold text-market-blue transition hover:bg-market-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-market-blue/40"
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
          className="absolute left-1/2 top-full z-[60] w-[min(calc(100vw-1.5rem),24rem)] -translate-x-1/2 rounded-b-2xl border border-market-line bg-white p-4 text-market-ink shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-market-muted">
              Delivery location
            </p>
            <button
              type="button"
              onClick={useExactLocation}
              className="inline-flex items-center gap-1 rounded-full border border-market-line px-2 py-1 text-[10px] font-semibold text-market-blue hover:bg-market-soft"
            >
              {detecting ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <LocateFixed className="h-3 w-3" aria-hidden />
              )}
              Use my exact location
            </button>
          </div>

          <p className="mt-1 text-[10px] text-market-muted">{sourceNote} · saved on this device for 30 days.</p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="delivery-county" className="text-[10px] font-semibold text-market-muted">
                County
              </label>
              <select
                id="delivery-county"
                value={draftCounty}
                onChange={(event) => {
                  setDraftCounty(event.target.value);
                  setDraftCity("");
                }}
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              >
                <option value="">All Liberia</option>
                {countyOptions.map((county) => (
                  <option key={county} value={county}>
                    {county}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="delivery-city" className="text-[10px] font-semibold text-market-muted">
                City / town
              </label>
              <input
                id="delivery-city"
                list="delivery-city-options"
                value={draftCity}
                onChange={(event) => setDraftCity(event.target.value)}
                placeholder="e.g. Monrovia"
                className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-2 text-xs"
              />
              <datalist id="delivery-city-options">
                {cityOptions.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>
          </div>

          <p className="mt-2 text-[10px] leading-snug text-market-muted">
            {loading
              ? "Checking approved delivery providers…"
              : selected?.note || "Delivery fees are confirmed from provider records."}
          </p>
          {selected?.available && (
            <p className="mt-1 text-[10px] text-market-muted">
              Standard from ${Number(selected.minStandardFee || 0).toFixed(2)} · Express from $
              {Number(selected.minExpressFee || 0).toFixed(2)}
            </p>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[10px] font-medium text-market-muted underline hover:no-underline"
            >
              Cancel
            </button>
            <Button
              type="button"
              size="sm"
              className="bg-market-blue text-xs text-white hover:bg-market-deep"
              onClick={saveLocation}
              disabled={loading}
            >
              <Check className="mr-1 h-3 w-3" aria-hidden /> Use this location
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
