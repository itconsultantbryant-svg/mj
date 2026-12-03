/** Legacy names that should never leak into the refreshed interface. */
const LEGACY_NAMES = /^(shoplib|markay hall|markayhall)$/i;

const configuredName = process.env.NEXT_PUBLIC_APP_NAME?.trim();

/** @type {string} */
export const SITE_NAME =
  configuredName && !LEGACY_NAMES.test(configuredName) ? configuredName : "Market Junction";

export const SITE_TAGLINE =
  "Built to ease shopping in Liberia. Buy and sell from anywhere, anytime — safe and fast delivery.";

export const SITE_DESCRIPTION =
  "Market Junction is Liberia's multivendor marketplace — buy and sell from anywhere, anytime, with safe and fast delivery.";

/** Public URL for the Market Junction logo */
export const LOGO_SRC = "/brand/market-junction-logo.png";

/** Campaign banners (text is baked into each artwork). */
export const CAMPAIGN_BANNERS = [
  {
    id: "campaign-favorite",
    title: "Find your next favorite",
    image: "/banners/market-junction-hero-1.webp",
    link: "/products",
  },
  {
    id: "campaign-liberia",
    title: "Buy and sell across Liberia",
    image: "/banners/market-junction-hero-2.webp",
    link: "/stores",
  },
  {
    id: "campaign-seller",
    title: "Open your online shop",
    image: "/banners/market-junction-hero-3.webp",
    link: "/seller/register",
  },
];

/** Decorative background banners used across storefront, auth, and portal surfaces. */
export const BACKGROUND_IMAGES = {
  shoppingPodium: "/backgrounds/shopping-podium.webp",
  brandPattern: "/backgrounds/brand-pattern.webp",
  sellerPackaging: "/backgrounds/seller-packaging.webp",
};

/** Homepage & catalog hero background (bundled so deploys always include the asset) */
export const BACKGROUND_BANNER_SRC = BACKGROUND_IMAGES.shoppingPodium;

/** Brand palette (matches logo) — navy & signal red */
export const BRAND = {
  navy: "#002161",
  red: "#E11A26",
  blue: "#002161",
};
