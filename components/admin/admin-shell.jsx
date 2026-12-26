"use client";

import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  FileBarChart,
  Images,
  LayoutDashboard,
  LifeBuoy,
  LineChart,
  Mail,
  MessageSquareText,
  Newspaper,
  Package,
  Plug,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  Tags,
  TicketPercent,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { PortalShell } from "@/components/shared/portal-shell";

const links = [
  { href: "/admin/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", Icon: Package },
  { href: "/admin/orders", label: "Orders", Icon: ShoppingCart },
  { href: "/admin/sellers", label: "Sellers", Icon: Store },
  { href: "/admin/delivery-companies", label: "Delivery", Icon: Truck },
  { href: "/admin/customers", label: "Customers", Icon: Users },
  { href: "/admin/categories", label: "Categories", Icon: Tags },
  { href: "/admin/homepage-banners", label: "Homepage banners", Icon: Images },
  { href: "/admin/blog/posts", label: "Blog", Icon: Newspaper, base: "/admin/blog" },
  { href: "/admin/marketing/coupons", label: "Marketing", Icon: TicketPercent, base: "/admin/marketing" },
  { href: "/admin/marketing/subscribers", label: "Newsletter", Icon: Mail, base: "/admin/marketing/subscribers" },
  { href: "/admin/feedback", label: "Feedback", Icon: MessageSquareText },
  { href: "/admin/support", label: "Support tickets", Icon: LifeBuoy },
  { href: "/admin/reports", label: "Reports", Icon: FileBarChart },
  { href: "/admin/finance", label: "Finance", Icon: Wallet },
  { href: "/admin/analytics", label: "Shop analytics", Icon: LineChart },
  { href: "/admin/settings/general", label: "Settings", Icon: Settings, base: "/admin/settings" },
  { href: "/admin/settings/exchange-rates", label: "Rates & audit", Icon: RefreshCw },
  { href: "/admin/assistant", label: "Assistant ops", Icon: Bot },
  { href: "/admin/integrations", label: "Integrations", Icon: Plug },
];

export function AdminShell({ children }) {
  const pathname = usePathname();
  if (pathname === "/admin/login") {
    return <div className="min-h-screen bg-muted/30">{children}</div>;
  }

  return (
    <PortalShell
      portalLabel="Admin console"
      homeHref="/admin/dashboard"
      links={links}
      headerNote="Market Junction operations"
      headerActions={
        <span className="hidden items-center gap-1.5 rounded-full bg-primary/5 px-3 py-1 text-xs font-medium text-primary sm:inline-flex">
          <BarChart3 className="h-3.5 w-3.5" aria-hidden />
          Live marketplace
        </span>
      }
    >
      {children}
    </PortalShell>
  );
}
