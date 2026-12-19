import { prisma } from "@/lib/prisma";

const DEFAULT_SOURCE_URL = "https://open.er-api.com/v6/latest/USD";
const MAX_STALE_MS = 24 * 60 * 60 * 1000;

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * @param {import("@prisma/client").ExchangeRate} row
 */
function formatRate(row, stale = false) {
  return {
    rate: row.rate,
    source: row.source,
    note: row.note,
    isOverride: row.isOverride,
    effectiveDate: row.effectiveDate,
    fetchedAt: row.fetchedAt,
    stale,
    ageHours: Math.round((Date.now() - new Date(row.fetchedAt).getTime()) / 3_600_000),
  };
}

/**
 * Return today's USD -> LRD rate. A configured provider is fetched once per
 * day; failures fall back to the most recent audited rate for up to 24 hours.
 * @param {{ allowStale?: boolean } | undefined} options
 */
export async function getUsdLrdRate(options = {}) {
  const effectiveDate = todayKey();
  const existing = await prisma.exchangeRate.findUnique({
    where: {
      baseCurrency_quoteCurrency_effectiveDate: {
        baseCurrency: "USD",
        quoteCurrency: "LRD",
        effectiveDate,
      },
    },
  });
  if (existing && !existing.isOverride) return formatRate(existing);
  if (existing?.isOverride) {
    // A stale manual override must not block the daily provider fetch:
    // return it only while today has no provider rate yet is handled below
    // by falling through to the fetch when the override is old.
    const ageMs = Date.now() - new Date(existing.fetchedAt).getTime();
    if (ageMs <= MAX_STALE_MS) return formatRate(existing, true);
  }

  const sourceUrl = process.env.EXCHANGE_RATE_API_URL || DEFAULT_SOURCE_URL;
  try {
    const response = await fetch(sourceUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`rate provider returned ${response.status}`);
    const data = await response.json();
    const rate = Number(data?.rates?.LRD);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1000) {
      throw new Error("rate provider returned an invalid LRD rate");
    }
    const saved = await prisma.exchangeRate.upsert({
      where: {
        baseCurrency_quoteCurrency_effectiveDate: {
          baseCurrency: "USD",
          quoteCurrency: "LRD",
          effectiveDate,
        },
      },
      create: {
        baseCurrency: "USD",
        quoteCurrency: "LRD",
        effectiveDate,
        rate,
        source: new URL(sourceUrl).hostname,
        note: data?.time_last_update_utc
          ? `Provider last update: ${data.time_last_update_utc}`
          : null,
      },
      update: {
        rate,
        source: new URL(sourceUrl).hostname,
        isOverride: false,
        note: data?.time_last_update_utc
          ? `Provider last update: ${data.time_last_update_utc}`
          : null,
      },
    });
    return formatRate(saved);
  } catch (error) {
    console.error(
      "[exchange-rate] provider fetch failed",
      error instanceof Error ? error.message : error
    );
    const latest = await prisma.exchangeRate.findFirst({
      where: { baseCurrency: "USD", quoteCurrency: "LRD" },
      orderBy: { fetchedAt: "desc" },
    });
    const age = latest ? Date.now() - new Date(latest.fetchedAt).getTime() : Infinity;
    if (latest && (options.allowStale || age <= MAX_STALE_MS)) {
      return formatRate(latest, true);
    }
    throw new Error(
      "Exchange rate is unavailable. Configure EXCHANGE_RATE_API_URL or set an admin override."
    );
  }
}

/**
 * @param {number} rate LRD per 1 USD
 * @param {number} usd
 */
export function usdToLrd(usd, rate) {
  return Math.round(Math.round(Number(usd || 0) * 100) * Number(rate)) / 100;
}

/**
 * @param {number} rate LRD per 1 USD
 * @param {number} lrd
 */
export function lrdToUsd(lrd, rate) {
  return Math.round(Number(lrd || 0) * 100 / Number(rate)) / 100;
}
