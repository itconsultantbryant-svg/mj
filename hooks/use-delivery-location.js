"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const DELIVERY_LOCATION_KEY = "shoplib_delivery_location";
export const DELIVERY_LOCATION_EVENT = "shoplib:location-changed";
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const PROMPT_FLAG = "shoplib_geo_prompted";

const EMPTY = {
  county: "",
  city: "",
  area: "",
  country: "Liberia",
  lat: null,
  lng: null,
  source: "",
  savedAt: 0,
};

/** @returns {typeof EMPTY | null} */
function readStored() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DELIVERY_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.savedAt && Date.now() - Number(parsed.savedAt) > RETENTION_MS) {
      window.localStorage.removeItem(DELIVERY_LOCATION_KEY);
      return null;
    }
    if (!parsed.county && !parsed.city) return null;
    return { ...EMPTY, ...parsed };
  } catch {
    return null;
  }
}

function persist(location) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DELIVERY_LOCATION_KEY, JSON.stringify(location));
  } catch {
    /* storage may be unavailable in private mode */
  }
}

/**
 * Single source of truth for the shopper's delivery location.
 *
 * Order of preference:
 * 1. A location the shopper already saved on this device (30-day retention).
 * 2. Browser geolocation (exact browsing location) reverse-geocoded to a
 *    Liberian county/city.
 * 3. IP-address geolocation.
 * 4. A sensible capital-city approximation so checkout is never blank.
 *
 * @param {{ autoDetect?: boolean }} [options]
 */
export function useDeliveryLocation({ autoDetect = true } = {}) {
  const [location, setLocationState] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const started = useRef(false);
  const inFlight = useRef(false);

  const apply = useCallback((next, { store = true } = {}) => {
    const merged = {
      ...EMPTY,
      ...next,
      savedAt: Date.now(),
    };
    setLocationState(merged);
    setReady(true);
    if (store) {
      persist(merged);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(DELIVERY_LOCATION_EVENT, { detail: merged }),
        );
      }
    }
    return merged;
  }, []);

  const setLocation = useCallback(
    (next, options) => apply(next, options),
    [apply],
  );

  const detect = useCallback(async () => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setDetecting(true);
    try {
      const res = await fetch("/api/geo", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.county && !data?.city) return null;
      return apply({
        county: data.county || "",
        city: data.city || "",
        area: data.area || "",
        country: data.country || "Liberia",
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        source: data.source || "ip",
      });
    } catch {
      return null;
    } finally {
      inFlight.current = false;
      setDetecting(false);
    }
  }, [apply]);

  const refineWithGps = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return null;
    // Re-prompt each visit until the exact location is confirmed, so the
    // top bar converges to GPS instead of staying stuck on IP/approx.
    if (sessionStorage.getItem(PROMPT_FLAG) === "1") return null;
    sessionStorage.setItem(PROMPT_FLAG, "1");
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            const res = await fetch(`/api/geo?lat=${latitude}&lng=${longitude}`, {
              cache: "no-store",
            });
            if (!res.ok) return resolve(null);
            const data = await res.json();
            if (!data?.county && !data?.city) return resolve(null);
            sessionStorage.removeItem(PROMPT_FLAG);
            return resolve(
              apply({
                county: data.county || "",
                city: data.city || "",
                area: data.area || "",
                country: data.country || "Liberia",
                lat: latitude,
                lng: longitude,
                source: "gps",
              }),
            );
          } catch {
            resolve(null);
          }
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60 * 1000 },
      );
    });
  }, [apply]);

  useEffect(() => {
    if (!autoDetect || started.current) return;
    started.current = true;

    const stored = readStored();
    if (stored && stored.source === "approximate") {
      // A previous visit fell back to Monrovia because detection failed.
      // Retry detection now so real IP/GPS can replace the placeholder.
      try {
        window.localStorage.removeItem(DELIVERY_LOCATION_KEY);
      } catch {
        /* ignore */
      }
      detect().then((result) => {
        if (!result) {
          setLocationState(stored);
          setReady(true);
        } else {
          refineWithGps();
        }
      });
      return;
    }
    if (stored) {
      setLocationState(stored);
      setReady(true);
      // Refresh stale IP-derived locations with exact GPS once per session;
      // also upgrade an "approximate" capital-city fallback when possible.
      if (stored.source !== "gps") {
        refineWithGps();
      }
      return;
    }

    detect().then((result) => {
      if (!result) {
        apply(
          {
            county: "Montserrado",
            city: "Monrovia",
            country: "Liberia",
            source: "approximate",
          },
          { store: true },
        );
      }
      refineWithGps();
    });
  }, [autoDetect, apply, detect, refineWithGps]);

  // Keep every consumer (location bar, checkout, product pages) in sync when
  // the shopper changes their location, even across tabs.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onLocation = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== "object") return;
      setLocationState({ ...EMPTY, ...detail });
      setReady(true);
    };

    const onStorage = (event) => {
      if (event.key !== DELIVERY_LOCATION_KEY) return;
      const stored = readStored();
      if (stored) {
        setLocationState(stored);
        setReady(true);
      }
    };

    window.addEventListener(DELIVERY_LOCATION_EVENT, onLocation);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(DELIVERY_LOCATION_EVENT, onLocation);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return {
    location,
    ready,
    detecting,
    setLocation,
    refresh: detect,
    refineWithGps,
  };
}
