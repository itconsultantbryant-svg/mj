"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OtpVerifyForm } from "@/components/auth/otp-verify-form";

export function SellerRegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState({
    name: "",
    identifier: "",
    password: "",
    phone: "",
    shopName: "",
    shopCity: "",
    shopCountry: "Liberia",
    shopCounty: "",
    businessCategory: "",
    businessLicense: "",
  });
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState("form");
  const [notice, setNotice] = useState("");
  const [devCode, setDevCode] = useState("");

  function setField(k, v) {
    setValues((s) => ({ ...s, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/sellers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!json.success) {
        toast.error(json.error || "Could not register");
        setSaving(false);
        return;
      }
      setDevCode(json.data?.devCode || "");
      setNotice(
        json.data?.sent
          ? `We sent a verification code to ${json.data.identifier}.`
          : "Enter the verification code to activate your seller account.",
      );
      setStep("otp");
    } catch {
      toast.error("Network error");
    }
    setSaving(false);
  }

  if (step === "otp") {
    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-primary/15 bg-primary/5 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden /> Verify your seller account
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{notice}</p>
        </div>
        <OtpVerifyForm
          identifier={values.identifier}
          role="seller"
          initialDevCode={devCode}
          onIdentifierChange={(value) => setField("identifier", value)}
          onVerified={() => {
            router.push(
              `/login?role=seller&verified=1&identifier=${encodeURIComponent(values.identifier)}`,
            );
          }}
        />
        <button
          type="button"
          onClick={() => setStep("form")}
          className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          Edit registration details
        </button>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Your name</Label>
          <Input id="name" required value={values.name} onChange={(e) => setField("name", e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Contact phone (optional)</Label>
          <Input id="phone" value={values.phone} onChange={(e) => setField("phone", e.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="identifier">Email or phone number</Label>
        <Input
          id="identifier"
          type="text"
          autoComplete="username"
          placeholder="you@example.com or +231 77 000 0000"
          required
          value={values.identifier}
          onChange={(e) => setField("identifier", e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          This becomes your seller login. You can use either an email or a phone number.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          value={values.password}
          onChange={(e) => setField("password", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="shopName">Shop name</Label>
        <Input
          id="shopName"
          required
          value={values.shopName}
          onChange={(e) => setField("shopName", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="businessCategory">Business category</Label>
        <Input
          id="businessCategory"
          placeholder="Retail, Fashion, Electronics…"
          value={values.businessCategory}
          onChange={(e) => setField("businessCategory", e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="shopCity">City</Label>
          <Input id="shopCity" value={values.shopCity} onChange={(e) => setField("shopCity", e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="shopCounty">County</Label>
          <Input id="shopCounty" value={values.shopCounty} onChange={(e) => setField("shopCounty", e.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="shopCountry">Country</Label>
        <Input
          id="shopCountry"
          value={values.shopCountry}
          onChange={(e) => setField("shopCountry", e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="businessLicense">Business license (optional)</Label>
        <Input
          id="businessLicense"
          placeholder="License number or document reference"
          value={values.businessLicense}
          onChange={(e) => setField("businessLicense", e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? "Creating shop…" : "Create shop"}
      </Button>
    </form>
  );
}
