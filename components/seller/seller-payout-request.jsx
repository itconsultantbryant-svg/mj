"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const FEE_RATE = 0.1;

/** @param {{ walletBalance: number; minPayout: number; phone?: string | null }} props */
export function SellerPayoutRequest({ walletBalance, minPayout, phone = "" }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("mtn_mobile_money");
  const [phoneNumber, setPhoneNumber] = useState(phone || "");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const gross = Number(amount) || 0;
  const fee = useMemo(() => Math.round(gross * FEE_RATE * 100) / 100, [gross]);
  const net = Math.max(0, Math.round((gross - fee) * 100) / 100);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/seller/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          method,
          phone: phoneNumber,
          notes: notes || null,
        }),
      });
      const j = await res.json();
      if (!j.success) {
        toast.error(j.error || "Could not submit");
      } else {
        toast.success(j.data?.message || "Withdrawal sent");
        setAmount("");
        setNotes("");
        router.refresh();
      }
    } catch {
      toast.error("Network error");
    }
    setSaving(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Withdraw to mobile money</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          Available balance: <span className="font-medium text-foreground">${walletBalance.toFixed(2)}</span> · Minimum:
          ${minPayout.toFixed(2)} · 10% withdrawal fee
        </p>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="amount">Amount ($)</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              min={minPayout}
              max={walletBalance}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="method">Mobile money</Label>
            <select
              id="method"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="mtn_mobile_money">MTN Mobile Money</option>
              <option value="orange_money">Orange Money</option>
            </select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="payout-phone">Receiving number</Label>
            <Input
              id="payout-phone"
              inputMode="tel"
              placeholder="+231…"
              required
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="rounded-lg border bg-muted/30 p-3 text-sm sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Withdrawal amount</span>
              <span className="font-medium">${gross.toFixed(2)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-muted-foreground">Platform fee (10%)</span>
              <span className="font-medium">-${fee.toFixed(2)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between border-t pt-1">
              <span className="font-medium">You receive</span>
              <span className="font-semibold text-primary">${net.toFixed(2)}</span>
            </div>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving || walletBalance < minPayout || !phoneNumber.trim()}>
              {saving ? "Sending…" : "Withdraw"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
