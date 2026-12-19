"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowRight, Heart, Menu, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/brand-logo";
import { AccountMenu } from "@/components/storefront/account-menu";
import { CurrencySwitcher } from "@/components/storefront/currency-switcher";
import { StorefrontSearchBar } from "@/components/storefront/storefront-search-bar";
import { useCartStore } from "@/store/cart-store";
import { useWishlistStore } from "@/store/wishlist-store";
import { useUiStore } from "@/store/ui-store";
import { useClientMounted } from "@/hooks/use-client-mounted";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/products", label: "Shop" },
  { href: "/stores", label: "Stores" },
  { href: "/track-order", label: "Track order" },
  { href: "/blog", label: "Journal" },
];

export function StorefrontHeader() {
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const count = useCartStore((s) => s.items.reduce((acc, i) => acc + i.quantity, 0));
  const wishlistCount = useWishlistStore((s) => s.items.length);
  const mounted = useClientMounted();
  const { status } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const wishlistHref =
    status === "authenticated"
      ? "/dashboard/wishlist"
      : `/login?role=customer&callbackUrl=${encodeURIComponent("/dashboard/wishlist")}`;

  return (
    <header className="sticky top-0 z-40 border-b border-market-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center gap-3 lg:h-[4.5rem]">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 rounded-full lg:hidden"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          <div className="flex min-w-0 shrink-0 items-center">
            <BrandLogo href="/" size="md" priority className="min-w-0" />
          </div>

          <nav className="hidden items-center gap-7 pl-6 text-[13px] font-semibold text-market-ink/65 lg:flex">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "relative py-2 transition hover:text-market-blue",
                    active && "text-market-blue"
                  )}
                >
                  {link.label}
                  <span
                    className={cn(
                      "absolute inset-x-0 -bottom-0.5 mx-auto h-0.5 w-5 rounded-full bg-market-blue transition-opacity",
                      active ? "opacity-100" : "opacity-0"
                    )}
                    aria-hidden
                  />
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto hidden min-w-0 flex-1 justify-end md:flex">
            <div className="w-full max-w-md">
              <StorefrontSearchBar
                placeholder="Search for products, brands and more…"
                inputClassName="h-10 rounded-full border-market-line bg-market-surface pl-10 pr-24 text-sm shadow-none focus-visible:ring-market-blue/30"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <Link
              href="/seller/register"
              className="mr-1 hidden rounded-full bg-market-ink px-4 py-2 text-xs font-semibold text-white transition hover:bg-market-blue xl:inline-flex"
            >
              Sell on Market Junction
            </Link>

            <Link
              href={wishlistHref}
              aria-label="Wishlist"
              className="relative hidden h-10 w-10 items-center justify-center rounded-full text-market-ink transition hover:bg-market-soft hover:text-market-blue sm:inline-flex"
            >
              <Heart className="h-5 w-5" />
              {mounted && wishlistCount > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-market-amber px-1 text-[10px] font-bold text-market-ink">
                  {wishlistCount > 9 ? "9+" : wishlistCount}
                </span>
              ) : null}
            </Link>

            <AccountMenu />

            <CurrencySwitcher size="sm" className="mr-0.5 hidden sm:inline-flex" />

            <Button
              variant="ghost"
              size="icon"
              type="button"
              className="relative h-10 w-10 rounded-full text-market-ink hover:bg-market-soft hover:text-market-blue"
              aria-label="Open cart"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag className="h-5 w-5" />
              {count > 0 ? (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-market-blue px-1 text-[10px] font-bold text-white">
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </Button>
          </div>
        </div>

        <div className="pb-3 md:hidden">
          <StorefrontSearchBar
            placeholder="Search for products, brands and more…"
            inputClassName="h-10 rounded-full border-market-line bg-market-surface pl-10 pr-24 text-sm shadow-none focus-visible:ring-market-blue/30"
          />
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-market-line bg-white lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-2 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-market-line py-3">
              <span className="text-sm font-medium text-market-ink">Prices in</span>
              <CurrencySwitcher size="sm" />
            </div>
            {[
              ...NAV_LINKS,
              { href: "/products?sort=sold", label: "Trending deals" },
              { href: "/dashboard", label: "My account" },
              { href: "/seller/register", label: "Sell on Market Junction" },
            ].map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between border-b border-market-line py-3 text-sm font-medium text-market-ink last:border-0 hover:text-market-blue"
              >
                {link.label}
                <ArrowRight className="h-4 w-4 text-market-ink/35" aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
