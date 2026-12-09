"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const OPTIONS = [
  "pending",
  "pending_reconciliation",
  "settled",
  "reconciled",
  "disputed",
  "failed",
  "written_off",
];

function money(cents, currency) {
  return `${currency} ${(Number(cents || 0) / 100).toFixed(2)}`;
}

function date(value) {
  return new Date(value).toLocaleString();
}

/** Admin reconciliation view for invoices, receipts, refunds, and arrival fees. */
export function FinanceManager() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState("reconciled");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/finance", { cache: "no-store" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not load financial records");
      setData(json.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load financial records");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(event) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId: selected, status, note }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not update record");
      toast.success("Financial record updated");
      setNote("");
      setSelected("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update record");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">Loading financial records…</p>;

  const records = data?.records || [];
  const refunds = data?.refunds || [];
  const arrivalFees = records.filter((r) => r.type === "delivery_fee_on_arrival");
  const pendingArrival = arrivalFees.filter((r) => r.status === "pending_reconciliation");
  const platformFees = records.filter((r) => r.type === "platform_fee");
  const platformFeeTotal = platformFees.reduce((sum, r) => {
    if (["reversed", "written_off", "failed"].includes(r.status)) return sum;
    return sum + Number(r.amountCents || 0);
  }, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Financial records</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{records.length}</p>
            <p className="text-xs text-muted-foreground">Invoices, receipts, and reconciliation entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Withdrawal fees retained</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{money(platformFeeTotal, "USD")}</p>
            <p className="text-xs text-muted-foreground">{platformFees.length} seller payout fee entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Arrival fees to reconcile</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{pendingArrival.length}</p>
            <p className="text-xs text-muted-foreground">Carrier-collected fees awaiting confirmation</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Refund requests</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{refunds.length}</p>
            <p className="text-xs text-muted-foreground">Completed refunds are written to the ledger</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Reconcile a record</CardTitle>
          <Button type="button" variant="ghost" size="icon" onClick={load} aria-label="Refresh financial records">
            <RefreshCw className="h-4 w-4" aria-hidden />
          </Button>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-[1.5fr_1fr_1.5fr_auto] md:items-end" onSubmit={save}>
            <div className="space-y-2">
              <Label htmlFor="finance-record">Record</Label>
              <select
                id="finance-record"
                value={selected}
                onChange={(event) => setSelected(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                required
              >
                <option value="">Choose a record…</option>
                {records.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.type} · {record.order?.code || record.reference || record.id} · {money(record.amountCents, record.currency)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="finance-status">Status</Label>
              <select
                id="finance-status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                {OPTIONS.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="finance-note">Reconciliation note</Label>
              <Input
                id="finance-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                placeholder="e.g. carrier collected LRD 650 on arrival"
              />
            </div>
            <Button type="submit" disabled={saving || !selected}>
              {saving ? "Saving…" : "Update"}
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            This only updates accounting status. It cannot charge a customer, issue a refund, or change an order.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      No financial records yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-mono text-xs">{record.order?.code || record.reference || "—"}</TableCell>
                      <TableCell className="text-xs">{record.type}</TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {money(record.amountCents, record.currency)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={record.status === "settled" || record.status === "reconciled" ? "secondary" : "outline"}>
                          {record.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{date(record.createdAt)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Refund requests</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refunds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No refund requests yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  refunds.map((refund) => (
                    <TableRow key={refund.id}>
                      <TableCell className="font-mono text-xs">{refund.order?.code || refund.orderId}</TableCell>
                      <TableCell className="text-right text-xs tabular-nums">USD {Number(refund.amount).toFixed(2)}</TableCell>
                      <TableCell className="text-xs">{refund.status}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{date(refund.createdAt)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
