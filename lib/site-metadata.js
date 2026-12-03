import { LOGO_SRC, SITE_DESCRIPTION, SITE_NAME } from "@/lib/brand";

/** Shared favicon / PWA / social preview icons (Market Junction logo). */
export const SITE_ICONS = {
  icon: [
    { url: "/icons/favicon-32.png", type: "image/png", sizes: "32x32" },
    { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
  ],
  apple: [{ url: "/icons/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  shortcut: "/icons/favicon-32.png",
};

const SOCIAL_IMAGE = "/banners/market-junction-hero-2.webp";

function resolveBaseUrl() {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
}

/**
 * @param {string} [description]
 */
export function createRootMetadata(description) {
  const desc = description || SITE_DESCRIPTION;

  return {
    metadataBase: resolveBaseUrl(),
    title: {
      default: `${SITE_NAME} — Buy & sell across Liberia`,
      template: `%s · ${SITE_NAME}`,
    },
    description: desc,
    manifest: "/manifest.json",
    icons: SITE_ICONS,
    other: {
      "mobile-web-app-capable": "yes",
    },
    openGraph: {
      title: `${SITE_NAME} — Buy & sell across Liberia`,
      description: desc,
      images: [{ url: SOCIAL_IMAGE, alt: SITE_NAME }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${SITE_NAME} — Buy & sell across Liberia`,
      description: desc,
      images: [SOCIAL_IMAGE],
    },
    appleWebApp: {
      title: SITE_NAME,
      statusBarStyle: "default",
    },
  };
}

/**
 * Section layouts inherit logo icons at every portal level.
 * @param {string} title
 * @param {string} [description]
 */
export function createSectionMetadata(title, description) {
  const desc = description || `${title} — ${SITE_NAME}`;
  return {
    title: {
      default: title,
      template: `%s · ${SITE_NAME}`,
    },
    description: desc,
    icons: SITE_ICONS,
    openGraph: {
      title: `${title} · ${SITE_NAME}`,
      description: desc,
      images: [{ url: SOCIAL_IMAGE, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · ${SITE_NAME}`,
      description: desc,
      images: [SOCIAL_IMAGE],
    },
  };
}
