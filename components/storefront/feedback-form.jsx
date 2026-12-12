"use client";

import { useState } from "react";
import { CheckCircle2, MessageSquareHeart, Send, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function FeedbackForm() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [sending, setSending] = useState(false);
  const [acknowledgement, setAcknowledgement] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const isEmail = contact.includes("@");
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || null,
          email: isEmail ? contact.trim() : null,
          phone: !isEmail && contact.trim() ? contact.trim() : null,
          message: message.trim(),
          rating: rating || null,
          source: "home-newsletter",
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not send feedback");
      setAcknowledgement(
        json.data?.acknowledgement ||
          "Thank you for your feedback. It has been received and passed to our admin team for review."
      );
      setOpen(false);
      setMessage("");
      setRating(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send feedback. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-4">
      {acknowledgement ? (
        <div
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-left"
          role="status"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <div>
            <p className="text-sm font-bold text-emerald-900">Feedback received</p>
            <p className="mt-1 text-sm leading-relaxed text-emerald-800">{acknowledgement}</p>
          </div>
        </div>
      ) : null}

      {!open && !acknowledgement ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className="w-full rounded-full border-market-line bg-white font-bold text-market-ink hover:border-market-blue hover:text-market-blue"
        >
          <MessageSquareHeart className="mr-2 h-4 w-4 text-market-blue" aria-hidden />
          Give feedback on the app
        </Button>
      ) : null}

      {open ? (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-2xl border border-market-line bg-white p-4 text-left shadow-sm"
        >
          <p className="text-sm font-bold text-market-ink">How is Market Junction treating you?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name (optional)"
              aria-label="Your name (optional)"
              className="rounded-xl border-market-line"
            />
            <Input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Email or phone (optional)"
              aria-label="Email or phone (optional)"
              className="rounded-xl border-market-line"
            />
          </div>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} star${value > 1 ? "s" : ""}`}
                onClick={() => setRating(value)}
                className="rounded-full p-1 transition hover:bg-market-amberSoft"
              >
                <Star
                  className={cn(
                    "h-5 w-5",
                    rating >= value ? "fill-market-amber text-market-amber" : "text-market-line"
                  )}
                  aria-hidden
                />
              </button>
            ))}
            <span className="ml-1 text-xs font-medium text-market-muted">Tap to rate</span>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us what works, what doesn't, or what you'd like to see…"
            required
            minLength={10}
            rows={4}
            aria-label="Your feedback"
            className="w-full rounded-xl border border-market-line bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-market-blue/40"
          />
          {error ? (
            <p className="text-xs font-semibold text-red-600" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={sending}
              className="flex-1 rounded-full bg-market-blue font-bold text-white hover:bg-market-deep"
            >
              <Send className="mr-2 h-4 w-4" aria-hidden />
              {sending ? "Sending…" : "Send feedback"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="rounded-full border-market-line font-bold text-market-ink"
            >
              Cancel
            </Button>
          </div>
          <p className="text-[11px] text-market-muted">
            Your feedback goes straight to the Market Junction admin team for review.
          </p>
        </form>
      ) : null}
    </div>
  );
}
