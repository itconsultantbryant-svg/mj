"use client";

import Link from "next/link";
import {
  Heart,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Package,
  RotateCcw,
  Settings,
  ShoppingBag,
  Star,
  Wallet,
} from "lucide-react";
import { NotificationsBell } from "@/components/shared/notifications-bell";
import { PortalShell } from "@/components/shared/portal-shell";

const links = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard },
  { href: "/dashboard/orders", label: "Orders", Icon: Package },
  { href: "/dashboard/wishlist", label: "Wishlist", Icon: Heart },
  { href: "/dashboard/reviews", label: "Reviews", Icon: Star },
  { href: "/dashboard/refunds", label: "Refunds", Icon: RotateCcw },
  { href: "/dashboard/wallet", label: "Wallet", Icon: Wallet },
  { href: "/dashboard/support", label: "Support", Icon: LifeBuoy },
  { href: "/dashboard/addresses", label: "Addresses", Icon: MapPin },
  { href: "/dashboard/settings", label: "Settings", Icon: Settings },
];

export function CustomerShell({ children }) {
  return (
    <PortalShell
      portalLabel="My account"
      homeHref="/dashboard"
      links={links}
      headerNote="Your orders, saved items, and account"
      headerActions={<NotificationsBell />}
      footer={
        <Link
          href="/products"
          className="flex items-center gap-2 rounded-xl bg-accent/10 px-3 py-2 text-xs font-semibold text-accent hover:bg-accent/15"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden />
          Continue shopping
        </Link>
      }
    >
      {children}
    </PortalShell>
  );
}
