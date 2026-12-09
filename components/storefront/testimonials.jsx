import { Quote, Star } from "lucide-react";

const TESTIMONIALS = [
  {
    name: "Aminata K.",
    location: "Monrovia",
    quote:
      "My order arrived the same day and the seller kept me updated the whole time. Paying with MoMo was simple.",
  },
  {
    name: "Joseph B.",
    location: "Paynesville",
    quote:
      "I found exactly what I needed at a better price than the market. The delivery fee was clear before checkout.",
  },
  {
    name: "Grace T.",
    location: "Gbarnga",
    quote:
      "Market Junction makes it easy to shop from home. The receipt and payment reference give me peace of mind.",
  },
];

/**
 * Social proof for guests, placed just before the newsletter band.
 */
export function Testimonials() {
  return (
    <section className="py-8 md:py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-market-blue sm:text-[11px]">
            Shopper stories
          </p>
          <h2 className="mt-1.5 font-display text-xl font-extrabold tracking-tight text-market-ink sm:text-2xl">
            Loved by shoppers across Liberia
          </h2>
        </div>

        <ul className="mt-5 grid gap-3.5 sm:grid-cols-3 sm:gap-4">
          {TESTIMONIALS.map((item) => (
            <li
              key={item.name}
              className="relative flex flex-col rounded-2xl border border-market-line bg-white p-5 shadow-[0_18px_36px_-34px_rgba(6,31,92,0.55)]"
            >
              <Quote className="h-6 w-6 text-market-amber/70" aria-hidden />
              <div className="mt-2 flex gap-0.5 text-market-amber" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-current" aria-hidden />
                ))}
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-market-ink/70">{item.quote}</p>
              <div className="mt-4 flex items-center gap-2 border-t border-market-line pt-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-market-soft font-display text-xs font-extrabold text-market-blue">
                  {item.name.slice(0, 1)}
                </span>
                <div>
                  <p className="text-xs font-bold text-market-ink">{item.name}</p>
                  <p className="text-[10px] text-market-muted">{item.location}, Liberia</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
