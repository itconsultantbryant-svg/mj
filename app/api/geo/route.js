import { NextResponse } from "next/server";
import {
  matchLiberiaCity,
  matchLiberiaCounty,
  nearestLiberiaCounty,
} from "@/lib/liberia-locations";

export const dynamic = "force-dynamic";

const USER_AGENT = "MarketJunction/1.0 (+https://market-junction.vercel.app)";

/** @param {Request} request */
function clientIp(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "";
  return request.headers.get("x-real-ip")?.trim() || "";
}

async function ipLookup(ip) {
  const url = ip ? `https://ipwho.is/${encodeURIComponent(ip)}` : "https://ipwho.is/";
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (!res.ok) throw new Error(`IP lookup failed (${res.status})`);
  const data = await res.json();
  if (data?.success === false) throw new Error(data?.message || "IP lookup failed");
  return data;
}

async function reverseLookup(lat, lng) {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("zoom", "10");
  url.searchParams.set("addressdetails", "1");
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  });
  if (!res.ok) throw new Error(`Reverse lookup failed (${res.status})`);
  return res.json();
}

function resolveLocation({ country, region, city, area, lat, lng }) {
  const inLiberia = !country || /liberia/i.test(String(country));
  let county = matchLiberiaCounty(region) || matchLiberiaCounty(city) || matchLiberiaCounty(area);
  if (!county && inLiberia && Number.isFinite(lat) && Number.isFinite(lng)) {
    county = nearestLiberiaCounty(lat, lng);
  }
  const resolvedCity = matchLiberiaCity(city) || matchLiberiaCity(area) || city || region || "";
  return {
    country: country || "Liberia",
    county,
    city: resolvedCity,
    area: area || "",
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    inLiberia,
  };
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const lat = Number.parseFloat(searchParams.get("lat") || "");
  const lng = Number.parseFloat(searchParams.get("lng") || "");
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  try {
    if (hasCoords) {
      const data = await reverseLookup(lat, lng);
      const address = data?.address || {};
      const resolved = resolveLocation({
        country: address.country,
        region: address.state || address.region || address.county,
        city: address.city || address.town || address.village || address.municipality,
        area: address.suburb || address.neighbourhood || address.hamlet,
        lat,
        lng,
      });
      return NextResponse.json({
        ...resolved,
        source: "gps",
        displayName: data?.display_name || "",
      });
    }

    const ip = clientIp(request);
    const data = await ipLookup(ip);
    const latitude = Number(data?.latitude);
    const longitude = Number(data?.longitude);
    const resolved = resolveLocation({
      country: data?.country,
      region: data?.region,
      city: data?.city,
      area: data?.district || data?.postal,
      lat: latitude,
      lng: longitude,
    });
    return NextResponse.json({
      ...resolved,
      ip: ip || null,
      source: "ip",
    });
  } catch (error) {
    console.error("[geo] lookup failed", error instanceof Error ? error.message : error);
    return NextResponse.json({
      country: "Liberia",
      county: "Montserrado",
      city: "Monrovia",
      area: "",
      lat: null,
      lng: null,
      inLiberia: true,
      source: "approximate",
    });
  }
}
