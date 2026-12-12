import { Mail } from "lucide-react";
import { NewsletterForm } from "@/components/storefront/newsletter-form";
import { FeedbackForm } from "@/components/storefront/feedback-form";

/**
 * Closing newsletter band for guests.
 */
export function NewsletterBand() {
  return (
    <section className="py-8 md:py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-[1.75rem] border border-market-line bg-gradient-to-br from-market-soft via-white to-market-amberSoft px-5 py-7 sm:px-8 sm:py-9">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-market-amber/25 blur-3xl" aria-hidden />
          <div className="relative grid items-center gap-5 sm:grid-cols-[1.1fr_0.9fr] sm:gap-8">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
                <Mail className="h-3.5 w-3.5" aria-hidden />
                Stay in the loop
              </p>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-market-ink sm:text-[1.75rem]">
                Get Exclusive Offers &amp; Updates
              </h2>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-market-muted">
                Join our newsletter and save more on your favourite products, fresh drops,
                and seller highlights.
              </p>
            </div>
            <div className="rounded-2xl border border-market-line bg-white/90 p-3.5 shadow-sm backdrop-blur sm:p-4">
              <NewsletterForm />
              <p className="mt-2 text-[10px] text-market-muted">No spam. Unsubscribe anytime.</p>
              <FeedbackForm />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
