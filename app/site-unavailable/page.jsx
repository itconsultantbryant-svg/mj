"use client";

import { useEffect, useState } from "react";
import { SITE_HOLD_MS } from "@/lib/site-lockdown";

const EXPIRED_COOKIE = "mh_site_expired=1; path=/; max-age=86400; SameSite=Lax";

export default function SiteUnavailablePage() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setElapsed(Date.now() - started), 1000);

    const holdLoop = setInterval(() => {
      fetch("/api/site-hold", { cache: "no-store" }).catch(() => {});
    }, 4000);

    const expireTimer = setTimeout(() => {
      document.cookie = EXPIRED_COOKIE;
      window.location.replace("/gone");
    }, SITE_HOLD_MS);

    return () => {
      clearInterval(tick);
      clearInterval(holdLoop);
      clearTimeout(expireTimer);
    };
  }, []);

  const minutes = Math.floor(elapsed / 60000);
  const seconds = Math.floor((elapsed % 60000) / 1000);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#0a0a0a",
        color: "#fafafa",
        fontFamily: "system-ui, sans-serif",
        padding: "2rem",
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          border: "3px solid rgba(255,255,255,0.15)",
          borderTopColor: "#fafafa",
          borderRadius: "50%",
          animation: "mh-spin 0.9s linear infinite",
        }}
      />
      <p style={{ marginTop: "1.5rem", fontSize: "1.125rem", fontWeight: 500 }}>Loading…</p>
      <p style={{ marginTop: "0.5rem", fontSize: "0.875rem", color: "rgba(255,255,255,0.55)" }}>
        Please wait while the site prepares your request.
      </p>
      <p style={{ marginTop: "1.25rem", fontSize: "0.75rem", color: "rgba(255,255,255,0.35)" }}>
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </p>
      <style>{`@keyframes mh-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
