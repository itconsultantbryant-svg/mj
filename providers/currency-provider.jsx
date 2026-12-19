"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const CURRENCY_KEY = "shoplib_display_currency";
export const CURRENCY_EVENT = "shoplib:currency-changed";

const CurrencyContext = createContext({
  currency: "USD",
  setCurrency: (/** @type {"USD" | "LRD"} */ _c) => {},
  rate: null,
  stale: false,
  fetchedAt: null,
  source: null,
  format: (/** @type {number} */ usd) => "",
  convert: (/** @type {number} */ usd) => 0,
});

export function useCurrency() {
  return useContext(CurrencyContext);
}

/**
 * Display-currency context. Default USD; customers can switch to LRD.
 * Prices stay USD server-side; display converts at the daily rate.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState("USD");
  const [rate, setRate] = useState(null);
  const [stale, setStale] = useState(false);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [source, setSource] = useState(null);
  const timer = useRef(null);

  const loadRate = useCallback(async () => {
    try {
      const res = await fetch("/api/exchange-rate", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const data = json?.data;
      if (data?.rate) {
        setRate(Number(data.rate));
        setStale(Boolean(data.stale));
        setFetchedAt(data.fetchedAt || null);
        setSource(data.source || null);
      }
    } catch {
      /* keep last good rate */
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CURRENCY_KEY);
      if (saved === "LRD" || saved === "USD") setCurrencyState(saved);
    } catch {
      /* ignore */
    }
    loadRate();
    // Daily refresh while the tab stays open (rate rolls over at midnight UTC).
    timer.current = window.setInterval(loadRate, 60 * 60 * 1000);
    const onCurrency = (event) => {
      const next = event?.detail;
      if (next === "USD" || next === "LRD") setCurrencyState(next);
    };
    const onStorage = (event) => {
      if (event.key === CURRENCY_KEY && (event.newValue === "USD" || event.newValue === "LRD")) {
        setCurrencyState(event.newValue);
      }
    };
    window.addEventListener(CURRENCY_EVENT, onCurrency);
    window.addEventListener("storage", onStorage);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      window.removeEventListener(CURRENCY_EVENT, onCurrency);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadRate]);

  const setCurrency = useCallback((next) => {
    if (next !== "USD" && next !== "LRD") return;
    setCurrencyState(next);
    try {
      window.localStorage.setItem(CURRENCY_KEY, next);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent(CURRENCY_EVENT, { detail: next }));
  }, []);

  const convert = useCallback(
    (usd) => {
      const value = Number(usd) || 0;
      if (currency === "LRD" && rate) return Math.round(value * rate * 100) / 100;
      return value;
    },
    [currency, rate]
  );

  const format = useCallback(
    (usd) => {
      const value = Number(usd) || 0;
      if (currency === "LRD" && rate) {
        const lrd = Math.round(value * rate);
        return `LRD ${lrd.toLocaleString("en-US")}`;
      }
      return `$${value.toFixed(2)}`;
    },
    [currency, rate]
  );

  const value = useMemo(
    () => ({ currency, setCurrency, rate, stale, fetchedAt, source, format, convert }),
    [currency, setCurrency, rate, stale, fetchedAt, source, format, convert]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}
