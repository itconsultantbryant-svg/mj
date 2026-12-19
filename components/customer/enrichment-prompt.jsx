"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Globe2, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DISMISS_KEY = "shoplib_enrichment_prompt_dismissed";

/**
 * One-time post-login invitation to enable opt-in personalized insights.
 * Shown to signed-in customers who have neither opted in nor dismissed it.
 * Skips the settings/account pages (they already host the full controls).
 */
export function EnrichmentPrompt() {
  const { data: session, status } = useSession();
  const pathname = usePathname() || "";
  const [visible, setVisible] = useState(false);
  const [handle, setHandle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "authenticated" || session?.user?.role !== "customer") return;
    if (pathname.startsWith("/dashboard/settings")) return;
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* storage unavailable: still show once */
    }
    let cancelled = false;
    fetch("/api/customer/enrichment/preferences", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        if (!json.data?.optIn) setVisible(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.role, session?.user?.id, pathname]);

  function dismiss() {
    setVisible(false);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  async function enable() {
    setSaving(true);
    setError("");
    try {
      const patch = await fetch("/api/customer/enrichment/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optIn: true,
          socialHandle: handle.trim() || null,
        }),
      });
      const json = await patch.json().catch(() => ({}));
      if (!patch.ok || !json.success) {
        throw new Error(json.error || "Could not enable insights");
      }
      if (handle.trim()) {
        await fetch("/api/customer/enrichment/refresh", { method: "POST" }).catch(() => {});
      }
      dismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enable insights");
    } finally {
      setSaving(false);
    }
  }

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-market-night/60 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Personalized shopping insights"
    >
      <div className="w-full max-w-md rounded-[1.5rem] border border-market-line bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-market-soft text-market-blue">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss"
            className="rounded-full p-1.5 text-market-muted transition hover:bg-market-soft hover:text-market-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <h2 className="mt-3 font-display text-lg font-extrabold tracking-tight text-market-ink">
          Get picks made just for you
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-market-muted">
          Enable <strong className="text-market-ink">personalized insights</strong> and
          Market Junction will use your views, orders and wishlist on this app —
          plus, if you add one, the <strong className="text-market-ink">public</strong> web
          presence of your own social handle — to suggest products you&apos;re more
          likely to love. We only keep broad interest tags, never access private
          accounts, and you can turn this off or erase it any time in Settings.
        </p>

        <div className="mt-4 space-y-1.5">
          <label htmlFor="enrichment-prompt-handle" className="text-xs font-bold uppercase tracking-wide text-market-muted">
            Your public social handle (optional)
          </label>
          <Input
            id="enrichment-prompt-handle"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@yourhandle or profile URL"
            className="rounded-xl border-market-line"
          />
        </div>

        {error ? (
          <p className="mt-2 text-xs font-semibold text-red-600" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex gap-2">
          <Button
            type="button"
            onClick={enable}
            disabled={saving}
            className="flex-1 rounded-full bg-market-blue font-bold text-white hover:bg-market-deep"
          >
            <Globe2 className="mr-2 h-4 w-4" aria-hidden />
            {saving ? "Enabling…" : "Enable insights"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={dismiss}
            className="rounded-full border-market-line font-bold text-market-ink"
          >
            Not now
          </Button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-market-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
          Fully optional. Manage or erase anytime in Dashboard → Settings.
        </p>
      </div>
    </div>
  );
}
