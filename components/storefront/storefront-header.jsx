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
  { href: "/seller/register", label: "Sell" },
  { href: "/track-order", label: "Track order" },
  { href: "/blog", label: "Blog" },
];

export function StorefrontHeader() {
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const count = useCartStore((s) => s.items.reduce((acc, i) => acc + i.quantity, 0));
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-primary/10 bg-background/95 shadow-[0_1px_0_0_rgba(0,33,97,0.04)] backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center gap-3 lg:h-[4.5rem]">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          <BrandLogo href="/" size="md" priority className="min-w-0 shrink-0" />

          <nav className="hidden flex-1 items-center gap-6 px-4 text-sm font-medium lg:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-muted-foreground transition hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden min-w-0 flex-1 md:mx-2 md:block md:max-w-lg">
            <StorefrontSearchBar />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <AccountMenu />
            <Button
              variant="ghost"
              size="icon"
              type="button"
              className="relative"
              aria-label="Open cart"
              onClick={() => setCartOpen(true)}
            >
              <ShoppingBag className="h-5 w-5" />
              {count > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </Button>
          </div>
        </div>

        <div className="pb-3 md:hidden">
          <StorefrontSearchBar />
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-primary/10 bg-background lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-2 sm:px-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between border-b border-border/60 py-3 text-sm font-medium text-foreground last:border-0 hover:text-primary"
              >
                {link.label}
                <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
