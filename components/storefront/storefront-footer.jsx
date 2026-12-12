import Link from "next/link";
import { Mail, MapPin, Phone, ArrowUpRight } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { BACKGROUND_IMAGES, SITE_NAME, SITE_TAGLINE } from "@/lib/brand";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { Button } from "@/components/ui/button";

const shopLinks = [
  { href: "/products", label: "All products" },
  { href: "/stores", label: "Stores" },
  { href: "/cart", label: "Cart" },
  { href: "/checkout", label: "Checkout" },
  { href: "/track-order", label: "Track order" },
  { href: "/compare", label: "Compare" },
];

const portalLinks = [
  { href: "/dashboard", label: "My account" },
  { href: "/seller/register", label: "Become a seller" },
  { href: "/seller/login", label: "Seller login" },
  { href: "/admin/login", label: "Admin" },
];

const legalLinks = [
  { href: "/pages/privacy", label: "Privacy policy" },
  { href: "/pages/terms", label: "Terms and conditions" },
  { href: "/blog", label: "Blog" },
];

export function StorefrontFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative mt-auto overflow-hidden bg-primary text-primary-foreground">
      <div className="h-1 w-full bg-accent" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.09]"
        style={{
          backgroundImage: `url(${BACKGROUND_IMAGES.brandPattern})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-24 top-0 h-64 w-64 rounded-full bg-accent/20 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-6 lg:col-span-5">
            <div className="inline-flex rounded-2xl bg-white px-4 py-3 shadow-lg">
              <BrandLogo href="/" size="lg" />
            </div>
            <p className="max-w-md text-base font-medium leading-relaxed text-white">{SITE_TAGLINE}</p>
            <p className="max-w-md text-sm leading-relaxed text-white/70">
              Shop from trusted independent sellers, compare products, and checkout securely — one marketplace
              built to make shopping easier across Liberia.
            </p>
            <ul className="space-y-2 text-sm text-white/75">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-white/60" aria-hidden />
                support@marketjunction.store
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-white/60" aria-hidden />
                +231 775 592 486
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-white/60" aria-hidden />
                Monrovia, Liberia
              </li>
            </ul>
          </div>

          <div className="grid gap-8 sm:grid-cols-3 lg:col-span-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-white">Shop</p>
              <ul className="mt-4 space-y-2.5">
                {shopLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-sm text-white/70 transition hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-white">Account</p>
              <ul className="mt-4 space-y-2.5">
                {portalLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-sm text-white/70 transition hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-wider text-white">Company</p>
              <ul className="mt-4 space-y-2.5">
                {legalLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group inline-flex items-center gap-1 text-sm text-white/70 transition hover:text-white"
                    >
                      {link.label}
                      <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-white/15 bg-white p-5 text-foreground shadow-xl sm:p-6">
              <p className="text-sm font-bold uppercase tracking-wider text-primary">Stay in the loop</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Get drops, deals, and new seller highlights — no spam, unsubscribe anytime.
              </p>
              <div className="mt-4">
                <NewsletterForm />
              </div>
              <Button className="mt-4 w-full" asChild>
                <Link href="/products">Start shopping</Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/15 pt-8 text-center sm:flex-row sm:text-left">
          <p className="text-xs text-white/60">
            © {year} {SITE_NAME}. All rights reserved. Built for easier shopping across Liberia.
          </p>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-white/60">
            <Link href="/pages/privacy" className="transition hover:text-white">
              Privacy
            </Link>
            <Link href="/pages/terms" className="transition hover:text-white">
              Terms
            </Link>
            <Link href="/seller/register" className="transition hover:text-white">
              Become a seller
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
