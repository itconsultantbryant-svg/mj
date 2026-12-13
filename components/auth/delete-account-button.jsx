"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle } from "lucide-react";

/**
 * Self-service account deletion (App Store / Play Store requirement).
 * Requires the current password; the server anonymizes the account and
 * disables login. Order/payment history is retained for legal records.
 *
 * @param {{ endpoint: string; accountLabel?: string }} props
 */
export function DeleteAccountButton({ endpoint, accountLabel = "account" }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Could not delete account");
      }
      toast.success("Your account has been deleted");
      await signOut({ redirect: false });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-red-200 bg-red-50/50 p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-red-800">
        <AlertTriangle className="h-4 w-4" aria-hidden />
        Delete {accountLabel}
      </h2>
      <p className="mt-1 text-sm text-red-700/80">
        This permanently disables your {accountLabel} and removes your personal
        details. Order and payment records are kept as required by law. This
        cannot be undone.
      </p>
      {!confirming ? (
        <Button
          type="button"
          variant="destructive"
          className="mt-3"
          onClick={() => setConfirming(true)}
        >
          Delete my {accountLabel}
        </Button>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="delete-account-password">Confirm your password</Label>
            <Input
              id="delete-account-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="max-w-sm bg-white"
            />
          </div>
          {error ? (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" disabled={busy}>
              {busy ? "Deleting…" : "Yes, delete permanently"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setConfirming(false);
                setPassword("");
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
