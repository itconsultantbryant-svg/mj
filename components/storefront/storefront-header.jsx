"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Menu, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/brand-logo";
import { AccountMenu } from "@/components/storefront/account-menu";
import { StorefrontSearchBar } from "@/components/storefront/storefront-search-bar";
import { useCartStore } from "@/store/cart-store";
import { useUiStore } from "@/store/ui-store";

const NAV_LINKS = [
  { href: "/products", label: "Products" },
  { href: "/stores", label: "Stores" },
  { href: "/track-order", label: "Track order" },
  { href: "/blog", label: "Journal" },
];

export function StorefrontHeader() {
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const count = useCartStore((s) => s.items.reduce((acc, i) => acc + i.quantity, 0));
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#eadfd7] bg-[#fefaf7]/95 backdrop-blur supports-[backdrop-filter]:bg-[#fefaf7]/85">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center gap-3 lg:h-[4.75rem]">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          {/* Mobile: the logo is centred. Desktop: it anchors the left rail. */}
          <div className="flex flex-1 justify-center lg:flex-none lg:justify-start">
            <BrandLogo href="/" size="md" priority className="min-w-0 shrink-0" />
          </div>

          <nav className="hidden items-center gap-7 pl-6 text-[13px] font-semibold text-[#0f152a]/70 lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition hover:text-[#c30b1d]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden min-w-0 flex-1 justify-end md:flex">
            <div className="w-full max-w-sm">
              <StorefrontSearchBar
                placeholder="Search products"
                inputClassName="h-10 rounded-full border-[#e8dcd3] bg-white pl-10 pr-24 text-sm shadow-sm focus-visible:ring-[#c30b1d]/30"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:gap-2">
            <Link
              href="/seller/register"
              className="mr-1 hidden rounded-full bg-[#0f152a] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#c30b1d] xl:inline-flex"
            >
              Sell on Market Junction
            </Link>
            <AccountMenu />
            <Button
              variant="ghost"
              size="icon"
              type="button"
              className="relative rounded-full hover:bg-[#c30b1d]/10"
              aria-label="Open cart"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag className="h-5 w-5 text-[#0f152a]" />
              {count > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c30b1d] px-1 text-[10px] font-bold text-white">
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </Button>
          </div>
        </div>

        <div className="pb-3 md:hidden">
          <StorefrontSearchBar
            placeholder="Search products"
            inputClassName="h-10 rounded-full border-[#e8dcd3] bg-white pl-10 pr-24 text-sm shadow-sm focus-visible:ring-[#c30b1d]/30"
          />
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-[#eadfd7] bg-[#fefaf7] lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-2 sm:px-6">
            {[
              ...NAV_LINKS,
              { href: "/products?sort=sold", label: "Trending" },
              { href: "/seller/register", label: "Sell on Market Junction" },
            ].map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between border-b border-[#eadfd7] py-3 text-sm font-medium text-[#0f152a] last:border-0 hover:text-[#c30b1d]"
              >
                {link.label}
                <ArrowRight className="h-4 w-4 text-[#0f152a]/40" aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
