"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Home, Store, PackageSearch, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Mobile-only bottom navigation for the storefront, matching the app-style
 * mockup: Home, Stores, Track, Account. Hidden on tablets and desktop where
 * the full header navigation is available.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();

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
      : `/login?role=customer&callbackUrl=${encodeURIComponent(pathname || "/")}`;

  const items = [
    { href: "/", label: "Home", Icon: Home, exact: true },
    { href: "/stores", label: "Stores", Icon: Store },
    { href: "/track-order", label: "Track", Icon: PackageSearch },
    { href: accountHref, label: "Account", Icon: UserRound },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#eadfd7] bg-[#fefaf7]/97 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-18px_rgba(15,21,42,0.45)] backdrop-blur md:hidden"
      aria-label="Storefront quick navigation"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {items.map(({ href, label, Icon, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname?.startsWith(`${href}/`);
          return (
            <li key={label} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[11px] font-medium transition",
                  active ? "text-[#c30b1d]" : "text-[#0f152a]/55 hover:text-[#0f152a]",
                )}
              >
                <Icon
                  className={cn("h-5 w-5", active ? "stroke-[2.2]" : "stroke-[1.7]")}
                  aria-hidden
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
