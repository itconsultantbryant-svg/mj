import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.marketjunction.store",
  appName: "Market Junction",
  webDir: "public",
  server: {
    // Remote-URL mode: the native shell loads the live storefront so the
    // SSR marketplace (auth, checkout, payments) works exactly as on web.
    url: "https://marketjunctionlib.store",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "always",
    limitsNavigationsToAppBoundDomains: false,
  },
  serverErrorHandler: undefined,
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: "#062e8a",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
      splashFullScreen: true,
      splashImmersive: true,
    },
  },
};

export default config;
