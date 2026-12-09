import { SITE_NAME } from "@/lib/brand";
import { createSectionMetadata } from "@/lib/site-metadata";
import { StorefrontHeader } from "@/components/storefront/storefront-header";
import { AnnouncementBar } from "@/components/storefront/announcement-bar";
import { StorefrontFooter } from "@/components/storefront/storefront-footer";
import { MobileTabBar } from "@/components/storefront/mobile-tab-bar";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { CartRemoteSync } from "@/components/storefront/cart-remote-sync";
import { LocationBar } from "@/components/storefront/location-bar";
import { CompareBar } from "@/components/storefront/compare-bar";
import { ShopAssistant } from "@/components/chat/shop-assistant";
import { InteractionTracker } from "@/components/chat/interaction-tracker";

export const metadata = createSectionMetadata("Shop", `Browse products and stores on ${SITE_NAME}`);

export default function StorefrontLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-accent"
      >
        Skip to content
      </a>
      <CartRemoteSync />
      <AnnouncementBar />
      <StorefrontHeader />
      <LocationBar />
      <main id="main-content" className="flex-1 pb-16 md:pb-0">{children}</main>
      <StorefrontFooter />
      <MobileTabBar />
      <CartDrawer />
      <CompareBar />
      <InteractionTracker />
      <ShopAssistant />
    </div>
  );
}
