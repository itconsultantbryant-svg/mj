"use client";

import { useState } from "react";
import { MessageSquareText, PackageSearch } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * @param {{
 *   descriptionHtml: string;
 *   reviews: { id: string; rating: number; title?: string | null; body?: string | null; createdAt: string; customerName: string }[];
 * }} props
 */
export function ProductDetailTabs({ descriptionHtml, reviews }) {
  const [tab, setTab] = useState("desc");

  return (
    <div className="rounded-2xl border border-market-line bg-white p-5 shadow-[0_20px_50px_-46px_rgba(6,31,92,0.55)] sm:p-6">
      <div className="flex gap-1 border-b border-market-line">
        <button
          type="button"
          className={cn(
            "relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-bold transition-colors",
            tab === "desc" ? "text-market-blue" : "text-market-muted hover:text-market-ink"
          )}
          onClick={() => setTab("desc")}
        >
          <PackageSearch className="h-4 w-4" aria-hidden />
          Description
          <span
            className={cn(
              "absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-market-blue transition-opacity",
              tab === "desc" ? "opacity-100" : "opacity-0"
            )}
            aria-hidden
          />
        </button>
        <button
          type="button"
          className={cn(
            "relative inline-flex items-center gap-1.5 px-3 py-2.5 text-sm font-bold transition-colors",
            tab === "reviews" ? "text-market-blue" : "text-market-muted hover:text-market-ink"
          )}
          onClick={() => setTab("reviews")}
        >
          <MessageSquareText className="h-4 w-4" aria-hidden />
          Reviews ({reviews.length})
          <span
            className={cn(
              "absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-market-blue transition-opacity",
              tab === "reviews" ? "opacity-100" : "opacity-0"
            )}
            aria-hidden
          />
        </button>
      </div>

      {tab === "desc" ? (
        <div
          className="prose prose-sm mt-5 max-w-none text-market-ink/70 motion-safe:animate-fade-in"
          dangerouslySetInnerHTML={{
            __html: descriptionHtml || "<p></p>",
          }}
        />
      ) : (
        <ul className="mt-5 space-y-3 motion-safe:animate-fade-in">
          {reviews.length === 0 ? (
            <li className="rounded-xl border border-market-line bg-market-surface px-4 py-5 text-sm text-market-muted">
              No reviews yet. Be the first to share your experience.
            </li>
          ) : (
            reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-market-line bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-market-ink">{r.customerName}</span>
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-market-amberDeep">
                    {r.rating} / 5
                  </span>
                </div>
                {r.title ? <p className="mt-2 text-sm font-semibold text-market-ink">{r.title}</p> : null}
                {r.body ? <p className="mt-1 text-sm leading-relaxed text-market-muted">{r.body}</p> : null}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
