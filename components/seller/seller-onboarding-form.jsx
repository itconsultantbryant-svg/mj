"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, FileCheck2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const POLICIES = [
  {
    key: "acceptTerms",
    title: "Market Junction Terms & Conditions",
    body: "I agree to marketplace rules, listing accuracy, and customer protection standards.",
  },
  {
    key: "acceptCommission",
    title: "Commission policy",
    body: "I understand Market Junction deducts the agreed commission from completed sales.",
  },
  {
    key: "acceptPayment",
    title: "Payment policy",
    body: "I understand payouts follow the marketplace settlement schedule and verification checks.",
  },
];

export function SellerOnboardingForm({ seller, access }) {
  const router = useRouter();
  const [values, setValues] = useState({
    shopName: seller.shopName || "",
    businessDetails: seller.businessDetails || "",
    businessAddress: seller.businessAddress || seller.shopAddress || "",
    businessCategories: seller.businessCategories || seller.businessCategory || "",
    shopCity: seller.shopCity || "",
    shopCounty: seller.shopCounty || "",
    shopCountry: seller.shopCountry || "Liberia",
    acceptTerms: Boolean(seller.termsAcceptedAt),
    acceptCommission: Boolean(seller.commissionPolicyAcceptedAt),
    acceptPayment: Boolean(seller.paymentPolicyAcceptedAt),
  });
  const [saving, setSaving] = useState(false);

  function setField(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    if (!values.acceptTerms || !values.acceptCommission || !values.acceptPayment) {
      toast.error("Accept all three policies to submit your shop.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/seller/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not submit business details");
        return;
      }
      toast.success(json.data?.message || "Submitted for admin review");
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {access?.rejected ? (
        <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-4">
          <p className="font-semibold text-destructive">Your shop application was declined</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {seller.rejectionReason || "Update your business details below and resubmit for review."}
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck2 className="h-4 w-4 text-primary" aria-hidden /> Business details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="shopName">Business / shop name</Label>
              <Input
                id="shopName"
                required
                value={values.shopName}
                onChange={(e) => setField("shopName", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="businessCategories">Product categories</Label>
              <Input
                id="businessCategories"
                required
                placeholder="Fashion, Electronics, Home & Living"
                value={values.businessCategories}
                onChange={(e) => setField("businessCategories", e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessAddress">Business address</Label>
            <Input
              id="businessAddress"
              required
              placeholder="Street, building, landmark"
              value={values.businessAddress}
              onChange={(e) => setField("businessAddress", e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="shopCity">City</Label>
              <Input id="shopCity" value={values.shopCity} onChange={(e) => setField("shopCity", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shopCounty">County</Label>
              <Input id="shopCounty" value={values.shopCounty} onChange={(e) => setField("shopCounty", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shopCountry">Country</Label>
              <Input id="shopCountry" value={values.shopCountry} onChange={(e) => setField("shopCountry", e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="businessDetails">About your business</Label>
            <textarea
              id="businessDetails"
              required
              rows={5}
              placeholder="Describe what you sell, where you source products, and how you handle delivery."
              value={values.businessDetails}
              onChange={(e) => setField("businessDetails", e.target.value)}
              className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
            <p className="text-xs text-muted-foreground">At least 20 characters. This is shown to admins during review.</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden /> Policies
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-5">
          {POLICIES.map((policy) => (
            <label
              key={policy.key}
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border p-3 transition",
                values[policy.key] ? "border-primary/30 bg-primary/5" : "hover:bg-muted/40",
              )}
            >
              <input
                type="checkbox"
                checked={values[policy.key]}
                onChange={(e) => setField(policy.key, e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#002161]"
              />
              <span>
                <span className="block text-sm font-semibold">{policy.title}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{policy.body}</span>
              </span>
            </label>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving} className="min-w-48">
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting…
            </>
          ) : (
            <>
              <CheckCircle2 className="mr-2 h-4 w-4" /> Submit for approval
            </>
          )}
        </Button>
        <p className="text-xs text-muted-foreground">
          Admin approval unlocks product uploads and the full seller dashboard.
        </p>
      </div>
    </form>
  );
}
