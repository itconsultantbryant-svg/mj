/**
 * Liberia location reference data used by the storefront location bar,
 * checkout auto-selection, and geo lookups.
 */

export const LIBERIA_COUNTIES = [
  { county: "Bomi", cities: ["Tubmanburg"] },
  { county: "Bong", cities: ["Gbarnga"] },
  { county: "Gbarpolu", cities: ["Bopolu"] },
  { county: "Grand Bassa", cities: ["Buchanan"] },
  { county: "Grand Cape Mount", cities: ["Robertsport"] },
  { county: "Grand Gedeh", cities: ["Zwedru"] },
  { county: "Grand Kru", cities: ["Barclayville"] },
  { county: "Lofa", cities: ["Voinjama"] },
  { county: "Margibi", cities: ["Kakata"] },
  { county: "Maryland", cities: ["Harper"] },
  { county: "Montserrado", cities: ["Monrovia", "Paynesville", "Brewerville"] },
  { county: "Nimba", cities: ["Ganta", "Sanniquellie"] },
  { county: "River Cess", cities: ["Cestos City"] },
  { county: "River Gee", cities: ["Fish Town"] },
  { county: "Sinoe", cities: ["Greenville"] },
];

const ALIASES = {
  "grand bassa": "Grand Bassa",
  "grand cape mount": "Grand Cape Mount",
  "grand gedeh": "Grand Gedeh",
  "grand kru": "Grand Kru",
  "river cess": "River Cess",
  "river gee": "River Gee",
  "riv ercess": "River Cess",
  "montserrado county": "Montserrado",
  "nimba county": "Nimba",
  "bong county": "Bong",
  "lofa county": "Lofa",
  "maryland county": "Maryland",
  "sinoe county": "Sinoe",
  "margibi county": "Margibi",
  "bomi county": "Bomi",
  "gbarpolu county": "Gbarpolu",
};

const CITY_TO_COUNTY = (() => {
  const map = new Map();
  for (const entry of LIBERIA_COUNTIES) {
    for (const city of entry.cities) map.set(city.toLowerCase(), entry.county);
  }
  map.set("monrovia", "Montserrado");
  map.set("paynesville", "Montserrado");
  map.set("brewerville", "Montserrado");
  map.set("gbarnga", "Bong");
  map.set("buchanan", "Grand Bassa");
  map.set("ganta", "Nimba");
  map.set("sanniquellie", "Nimba");
  map.set("kakata", "Margibi");
  map.set("harper", "Maryland");
  map.set("voinjama", "Lofa");
  map.set("zwedru", "Grand Gedeh");
  map.set("robertsport", "Grand Cape Mount");
  map.set("tubmanburg", "Bomi");
  map.set("greenville", "Sinoe");
  map.set("fish town", "River Gee");
  map.set("bopolu", "Gbarpolu");
  map.set("cestos city", "River Cess");
  map.set("barclayville", "Grand Kru");
  return map;
})();

const COUNTY_BY_NORMALIZED = new Map(
  LIBERIA_COUNTIES.map((entry) => [entry.county.toLowerCase(), entry.county]),
);

/** @param {unknown} value */
export function matchLiberiaCounty(value) {
  if (!value) return "";
  const raw = String(value).toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  if (ALIASES[raw]) return ALIASES[raw];
  if (COUNTY_BY_NORMALIZED.has(raw)) return COUNTY_BY_NORMALIZED.get(raw);
  if (CITY_TO_COUNTY.has(raw)) return CITY_TO_COUNTY.get(raw);

  for (const [name, county] of COUNTY_BY_NORMALIZED) {
    if (raw.includes(name)) return county;
  }
  for (const [city, county] of CITY_TO_COUNTY) {
    if (raw.includes(city)) return county;
  }
  return "";
}

/** @param {unknown} value */
export function matchLiberiaCity(value) {
  if (!value) return "";
  const raw = String(value).toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
  if (!raw) return "";
  for (const [city, county] of CITY_TO_COUNTY) {
    if (raw === city || raw.includes(city)) {
      const entry = LIBERIA_COUNTIES.find((e) => e.county === county);
      const canonical = entry?.cities.find((c) => c.toLowerCase() === city);
      return canonical || value;
    }
  }
  return "";
}

export function citiesForCounty(county) {
  const match = LIBERIA_COUNTIES.find(
    (entry) => entry.county.toLowerCase() === String(county || "").toLowerCase(),
  );
  return match?.cities ?? [];
}

/**
 * Approximate coordinates for each county, used when IP/reverse geocoding
 * returns a nearby but unrecognized place name.
 */
export const COUNTY_CENTERS = {
  Bomi: [6.75, -10.83],
  Bong: [7.0, -9.5],
  Gbarpolu: [7.25, -10.5],
  "Grand Bassa": [6.0, -9.75],
  "Grand Cape Mount": [7.0, -11.25],
  "Grand Gedeh": [5.75, -8.0],
  "Grand Kru": [4.75, -8.5],
  Lofa: [8.0, -9.75],
  Margibi: [6.5, -10.0],
  Maryland: [4.5, -7.75],
  Montserrado: [6.3, -10.75],
  Nimba: [7.0, -8.75],
  "River Cess": [5.5, -9.5],
  "River Gee": [5.0, -7.75],
  Sinoe: [5.25, -9.0],
};

/** @param {number} lat @param {number} lng */
export function nearestLiberiaCounty(lat, lng) {
  let best = "";
  let bestDistance = Infinity;
  for (const [county, [clat, clng]] of Object.entries(COUNTY_CENTERS)) {
    const d = (clat - lat) ** 2 + (clng - lng) ** 2;
    if (d < bestDistance) {
      bestDistance = d;
      best = county;
    }
  }
  return best;
}
