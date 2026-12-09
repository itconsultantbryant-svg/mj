"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/brand/brand-logo";
import { cn } from "@/lib/utils";

/**
 * Shared dashboard chrome for the admin, seller, customer, and delivery
 * portals. Keeps the navy/white/red brand language consistent while giving
 * each portal its own label, navigation, and header accessories.
 *
 * @param {{
 *   portalLabel: string;
 *   homeHref: string;
 *   links: { href: string; label: string; Icon: import("react").ComponentType<{ className?: string }>; base?: string }[];
 *   children: import("react").ReactNode;
 *   headerNote?: string;
 *   headerActions?: import("react").ReactNode;
 *   footer?: import("react").ReactNode;
 * }} props
 */
export function PortalShell({
  portalLabel,
  homeHref,
  links,
  children,
  headerNote,
  headerActions,
  footer,
}) {
  const pathname = usePathname();

  const isActive = (link) => {
    const base = link.base || link.href;
    if (pathname === link.href) return true;
    return pathname.startsWith(`${base}/`);
  };

  return (
    <div className="flex min-h-screen bg-[#f6f8fc]">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-primary/10 bg-white md:flex">
        <div className="flex h-20 flex-col justify-center border-b border-primary/10 px-4">
          <BrandLogo href={homeHref} size="sm" />
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            {portalLabel}
          </span>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label={`${portalLabel} navigation`}>
          {links.map((link) => {
            const active = isActive(link);
            const Icon = link.Icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                  active
                    ? "bg-primary font-medium text-white shadow-sm"
                    : "text-muted-foreground hover:bg-primary/5 hover:text-primary",
                )}
              >
                {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
                <span className="truncate">{link.label}</span>
              </Link>
            );
          })}
          <Link
            href="/"
            className="mt-2 flex items-center gap-3 rounded-xl border border-dashed border-primary/25 px-3 py-2.5 text-sm font-medium text-primary transition hover:bg-primary/5"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">Go to marketplace</span>
          </Link>
        </nav>

        {footer ? <div className="border-t border-primary/10 p-3">{footer}</div> : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-primary/10 bg-white/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-3">
              <BrandLogo href={homeHref} size="sm" className="md:hidden" />
              {headerNote ? (
                <span className="hidden truncate text-sm text-muted-foreground md:inline">{headerNote}</span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {headerActions}
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <Link href="/">
                  <Store className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  Marketplace
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
              >
                <LogOut className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Sign out
              </Button>
            </div>
          </div>

          {/* Mobile navigation stays usable instead of disappearing. */}
          <nav
            className="flex gap-1 overflow-x-auto border-t border-primary/5 px-2 py-2 md:hidden"
            aria-label={`${portalLabel} navigation`}
          >
            {links.map((link) => {
              const active = isActive(link);
              const Icon = link.Icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition",
                    active ? "bg-primary text-white" : "bg-muted/60 text-muted-foreground hover:bg-muted",
                  )}
                >
                  {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden /> : null}
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
