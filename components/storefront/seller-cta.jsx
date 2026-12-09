import Link from "next/link";
import { ArrowRight, CheckCircle2, Store, Truck, Wallet } from "lucide-react";
import { SITE_NAME } from "@/lib/brand";

const PERKS = [
  { Icon: Store, label: "Free shop setup in minutes" },
  { Icon: Wallet, label: "Fast payouts to MTN or Orange Money" },
  { Icon: Truck, label: "Trusted delivery across Liberia" },
];

/**
 * Seller conversion band. Kept above the signed-in live picks rail so the
 * real-time products appear directly below it.
 */
export function SellerCta() {
  return (
    <section className="py-8 md:py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-market-night via-market-deep to-market-blue px-5 py-8 text-white shadow-[0_30px_60px_-42px_rgba(6,31,92,0.95)] sm:px-8 sm:py-10 lg:px-10">
          <div className="pointer-events-none absolute inset-0 opacity-20 marketing-grid" aria-hidden />
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-market-amber/25 blur-3xl" aria-hidden />

          <div className="relative grid items-center gap-7 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-market-amber">
                For sellers
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-[1.05] tracking-tight sm:text-3xl lg:text-[2.2rem]">
                Open your online shop
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/70">
                Join {SITE_NAME} and reach shoppers across Liberia. Manage products,
                track orders, and get paid straight to your mobile money wallet.
              </p>
              <Link
                href="/seller/register"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-extrabold text-market-blue transition hover:bg-market-amber hover:text-market-ink"
              >
                Start selling
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <p className="mt-3 text-[11px] text-white/55">
                Already selling?{" "}
                <Link href="/seller/login" className="font-semibold text-market-amber hover:underline">
                  Seller login
                </Link>
              </p>
            </div>

            <ul className="grid gap-2.5 sm:gap-3">
              {PERKS.map(({ Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3 backdrop-blur-sm"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-market-amber">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-xs font-semibold text-white/85 sm:text-sm">{label}</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-market-amber/80" aria-hidden />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
