"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Flame, Heart, Home, LayoutGrid, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Mobile-only bottom navigation matching the marketplace design: Home,
 * Categories, Deals, Wishlist, Account. Hidden on tablets and desktop where
 * the full header navigation is available.
 */
export function MobileTabBar() {
  const pathname = usePathname() || "/";
  const { data: session, status } = useSession();
  const [hash, setHash] = useState("");

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const role = session?.user?.role;
  const accountHref =
    status === "authenticated"
      ? role === "seller"
        ? "/seller/dashboard"
        : role === "delivery"
          ? "/delivery/dashboard"
          : role === "admin"
            ? "/admin/dashboard"
            : "/dashboard"
      : `/login?role=customer&callbackUrl=${encodeURIComponent(pathname)}`;
  const wishlistHref =
    status === "authenticated"
      ? "/dashboard/wishlist"
      : `/login?role=customer&callbackUrl=${encodeURIComponent("/dashboard/wishlist")}`;

  const items = [
    {
      href: "/",
      label: "Home",
      Icon: Home,
      active: pathname === "/" && hash !== "#deals",
    },
    {
      href: "/products",
      label: "Categories",
      Icon: LayoutGrid,
      active: pathname === "/products" || pathname.startsWith("/category"),
    },
    {
      href: "/#deals",
      label: "Deals",
      Icon: Flame,
      active: pathname === "/" && hash === "#deals",
    },
    {
      href: wishlistHref,
      label: "Wishlist",
      Icon: Heart,
      active: pathname.startsWith("/dashboard/wishlist"),
    },
    {
      href: accountHref,
      label: "Account",
      Icon: UserRound,
      active:
        pathname.startsWith("/dashboard") &&
        !pathname.startsWith("/dashboard/wishlist"),
    },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-market-line bg-white/97 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgba(6,31,92,0.55)] backdrop-blur md:hidden"
      aria-label="Storefront quick navigation"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {items.map(({ href, label, Icon, active }) => (
          <li key={label} className="flex-1">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[10px] font-bold transition",
                active ? "text-market-blue" : "text-market-muted hover:text-market-ink"
              )}
            >
              <span
                className={cn(
                  "absolute -top-0.5 h-0.5 w-6 rounded-full bg-market-blue transition-opacity",
                  active ? "opacity-100" : "opacity-0"
                )}
                aria-hidden
              />
              <Icon
                className={cn("h-5 w-5", active ? "stroke-[2.2]" : "stroke-[1.7]")}
                aria-hidden
              />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
