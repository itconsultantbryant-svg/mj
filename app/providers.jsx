"use client";

import { SessionProvider } from "next-auth/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { ServiceWorkerRegister } from "@/components/shared/service-worker-register";
import { AppSplash } from "@/components/brand/app-splash";
import { WishlistSync } from "@/components/storefront/wishlist-sync";
import { CurrencyProvider } from "@/providers/currency-provider";
import { EnrichmentPrompt } from "@/components/customer/enrichment-prompt";

export function Providers({ children }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <SessionProvider>
      <QueryClientProvider client={queryClient}>
        <AppSplash />
        <WishlistSync />
        <CurrencyProvider>
          <ServiceWorkerRegister />
          {children}
          <EnrichmentPrompt />
        </CurrencyProvider>
        <Toaster richColors position="top-center" />
      </QueryClientProvider>
    </SessionProvider>
  );
}
