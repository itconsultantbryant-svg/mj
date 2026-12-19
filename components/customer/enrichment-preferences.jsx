"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe2, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";

/**
 * Opt-in enrichment preferences: customers explicitly enable public-web
 * personalization, declare a public handle, review the inferred
 * interests, and can erase the derived profile at any time.
 */
export function EnrichmentPreferences() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [optIn, setOptIn] = useState(false);
  const [handle, setHandle] = useState("");
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    fetch("/api/customer/enrichment/preferences")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setOptIn(Boolean(json.data.optIn));
          setHandle(json.data.socialHandle || "");
          setProfile(json.data.profile || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function patch(body, successMessage) {
    setSaving(true);
    try {
      const res = await fetch("/api/customer/enrichment/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not save");
      setOptIn(Boolean(json.data.optIn));
      setProfile(json.data.profile || null);
      toast.success(successMessage);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function refreshNow() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/customer/enrichment/refresh", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not refresh");
      setProfile(json.data.profile);
      toast.success("Personalized insights refreshed");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not refresh");
    } finally {
      setRefreshing(false);
    }
  }

  async function erase() {
    setSaving(true);
    try {
      const res = await fetch("/api/customer/enrichment/preferences", { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not erase");
      setProfile(null);
      toast.success("Enrichment profile erased");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not erase");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return null;

  const interests = Array.isArray(profile?.interests) ? profile.interests : [];

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Globe2 className="h-4 w-4 text-primary" aria-hidden />
          Personalized shopping insights (optional)
        </CardTitle>
        <CardDescription>
          With your permission, Market Junction may look at the <strong>public</strong> web
          presence of a handle you declare here to suggest products you&apos;re
          more likely to love — in addition to your views, orders and wishlist
          on Market Junction. We never access private or logged-in accounts,
          never store posts, and only keep broad interest tags (e.g.
          &ldquo;fashion&rdquo;, &ldquo;football&rdquo;). Turn this off any time
          and the derived profile is deleted immediately.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-primary"
            checked={optIn}
            onChange={(e) => patch({ optIn: e.target.checked }, e.target.checked ? "Opted in — thank you" : "Opted out; enrichment profile deleted")}
          />
          <span>
            <span className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
              Enable public-web personalization
            </span>
            <span className="block text-xs text-muted-foreground">
              Consent is required before any enrichment runs.
            </span>
          </span>
        </label>

        <div className="space-y-2">
          <Label htmlFor="social-handle">Your public social handle (optional)</Label>
          <div className="flex gap-2">
            <Input
              id="social-handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@yourhandle or profile URL"
              className="max-w-sm"
            />
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => patch({ socialHandle: handle.trim() || null }, "Handle saved")}
            >
              Save handle
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Only use a handle that is public and yours. Leave blank to use your
            name only.
          </p>
        </div>

        {optIn ? (
          <div className="space-y-3 rounded-lg bg-muted/50 p-3">
            <p className="text-sm font-medium">Your inferred interests</p>
            {interests.length ? (
              <div className="flex flex-wrap gap-1.5">
                {interests.map((tag) => (
                  <Badge key={tag} variant="secondary" className="capitalize">
                    {tag}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No profile yet. Refresh to generate tags from public sources.
              </p>
            )}
            {profile?.refreshedAt ? (
              <p className="text-xs text-muted-foreground">
                Last refreshed {new Date(profile.refreshedAt).toLocaleString()}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={refreshNow} disabled={refreshing}>
                <RefreshCw className={`mr-2 h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
                {refreshing ? "Refreshing…" : "Refresh insights"}
              </Button>
              {profile ? (
                <Button type="button" size="sm" variant="outline" onClick={erase} disabled={saving}>
                  <Trash2 className="mr-2 h-3.5 w-3.5" aria-hidden />
                  Erase my enrichment profile
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
