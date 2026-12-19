"use client";

import { useState } from "react";

/**
 * Google sign-in button. Sellers (existing shop owners) who sign in with
 * Google land in their seller dashboard; everyone else gets/links a
 * customer account in the signIn callback (lib/auth.js).
 *
 * @param {{ callbackUrl?: string; intent?: "signin" | "signup" }} props
 */
export function GoogleSignInButton({ callbackUrl = "/", intent = "signin" }) {
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    const { signIn } = await import("next-auth/react");
    await signIn("google", { callbackUrl });
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-market-line bg-white text-sm font-bold text-market-ink shadow-sm transition hover:border-market-blue/40 hover:text-market-blue disabled:opacity-60"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
      </svg>
      {busy ? "Redirecting to Google…" : intent === "signup" ? "Continue with Google" : "Continue with Google"}
    </button>
  );
}
