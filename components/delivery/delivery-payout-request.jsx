"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** @param {{ walletBalance: number; minPayout: number; phone?: string | null }} props */
export function DeliveryPayoutRequest({ walletBalance, minPayout, phone = "" }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("mtn_mobile_money");
  const [phoneNumber, setPhoneNumber] = useState(phone || "");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/delivery/payouts", {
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
        <CardTitle className="text-base">Withdraw delivery funds</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          Available balance: <span className="font-medium text-foreground">${walletBalance.toFixed(2)}</span> · Minimum:
          ${minPayout.toFixed(2)} · No withdrawal fee
        </p>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <div className="space-y-2">
            <Label htmlFor="d-amount">Amount ($)</Label>
            <Input
              id="d-amount"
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
            <Label htmlFor="d-method">Mobile money</Label>
            <select
              id="d-method"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="mtn_mobile_money">MTN Mobile Money</option>
              <option value="orange_money">Orange Money</option>
            </select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="d-phone">Receiving number</Label>
            <Input
              id="d-phone"
              inputMode="tel"
              placeholder="+231…"
              required
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="d-notes">Notes (optional)</Label>
            <Input id="d-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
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
