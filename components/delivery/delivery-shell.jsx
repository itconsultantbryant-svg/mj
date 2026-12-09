"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, MapPinned, Settings2, Truck, Users, Wallet } from "lucide-react";
import { PortalShell } from "@/components/shared/portal-shell";

const links = [
  { href: "/delivery/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/delivery/assignments", label: "Deliveries", Icon: Truck },
  { href: "/delivery/riders", label: "Riders", Icon: Users },
  { href: "/delivery/wallet", label: "Wallet", Icon: Wallet },
  { href: "/delivery/settings", label: "Pricing & coverage", Icon: MapPinned },
];

export function DeliveryShell({ children }) {
  const pathname = usePathname();
  if (pathname === "/delivery/login" || pathname === "/delivery/register") {
    return <div className="min-h-screen bg-muted/30">{children}</div>;
  }

  return (
    <PortalShell
      portalLabel="Delivery portal"
      homeHref="/delivery/dashboard"
      links={links}
      headerNote="Manage deliveries, riders, and coverage"
      footer={
        <Link
          href="/delivery/settings"
          className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground hover:bg-muted"
        >
          <Settings2 className="h-4 w-4" aria-hidden />
          Update pricing anytime
        </Link>
      }
    >
      {children}
    </PortalShell>
  );
}
