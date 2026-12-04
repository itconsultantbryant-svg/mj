"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  BadgeCheck,
  BarChart3,
  Banknote,
  Boxes,
  LayoutDashboard,
  Megaphone,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Wallet,
} from "lucide-react";
import { NotificationsBell } from "@/components/shared/notifications-bell";
import { PortalShell } from "@/components/shared/portal-shell";

const links = [
  { href: "/seller/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/seller/onboarding", label: "Business setup", Icon: BadgeCheck },
  { href: "/seller/analytics", label: "Analytics", Icon: BarChart3 },
  { href: "/seller/products", label: "Products", Icon: Package },
  { href: "/seller/inventory", label: "Inventory", Icon: Boxes },
  { href: "/seller/orders", label: "Orders", Icon: ShoppingBag },
  { href: "/seller/reviews", label: "Reviews", Icon: Star },
  { href: "/seller/advertisements", label: "Advertisements", Icon: Megaphone },
  { href: "/seller/shop", label: "Shop", Icon: Store },
  { href: "/seller/payouts", label: "Payouts", Icon: Banknote },
  { href: "/seller/wallet", label: "Wallet", Icon: Wallet },
  { href: "/seller/settings", label: "Settings", Icon: Settings },
];

export function SellerShell({ children }) {
  const pathname = usePathname();
  if (pathname === "/seller/login" || pathname === "/seller/register") {
    return <div className="min-h-screen bg-muted/30">{children}</div>;
  }

  return (
    <PortalShell
      portalLabel="Seller portal"
      homeHref="/seller/dashboard"
      links={links}
      headerNote="Manage your shop, products, orders, and payouts"
      headerActions={<NotificationsBell />}
      footer={
        <Link
          href="/seller/products/new"
          className="flex items-center gap-2 rounded-xl bg-primary/5 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/10"
        >
          <Package className="h-4 w-4" aria-hidden />
          Add a new product
        </Link>
      }
    >
      {children}
    </PortalShell>
  );
}
