"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

/**
 * Admin control for the daily USD/LRD rate used by mixed-currency discovery
 * and quotes. Every override is written to the admin audit log.
 */
export function ExchangeRatesManager() {
  const [data, setData] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rate, setRate] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ratesRes, logsRes] = await Promise.all([
        fetch("/api/admin/exchange-rates", { cache: "no-store" }),
        fetch("/api/admin/audit-logs?limit=20", { cache: "no-store" }),
      ]);
      const [ratesJson, logsJson] = await Promise.all([ratesRes.json(), logsRes.json()]);
      if (!ratesJson.success) throw new Error(ratesJson.error || "Could not load rates");
      setData(ratesJson.data);
      setRate(ratesJson.data.current?.rate ? String(ratesJson.data.current.rate) : "");
      setLogs(logsJson.success ? logsJson.data : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load exchange rates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveOverride(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/exchange-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rate: Number(rate),
          note: note.trim() || "Manual admin override",
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not save rate");
      toast.success("USD/LRD override saved");
      setNote("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save rate");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading exchange rates…</p>;
  }

  const current = data?.current;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Current USD → LRD rate</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {current ? (
            <>
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold tabular-nums">{Number(current.rate).toFixed(2)}</span>
                <span className="text-sm text-muted-foreground">LRD per 1 USD</span>
                {current.isOverride ? <Badge variant="secondary">Manual override</Badge> : null}
                {current.stale ? <Badge variant="destructive">Stale fallback</Badge> : null}
              </div>
              <dl className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <div>
                  <dt className="font-semibold text-foreground">Source</dt>
                  <dd>{current.source || "unknown"}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Fetched</dt>
                  <dd>{formatDate(current.fetchedAt)}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Effective date</dt>
                  <dd>{current.effectiveDate}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-foreground">Age</dt>
                  <dd>{current.ageHours ?? 0} hours</dd>
                </div>
              </dl>
              {current.note ? <p className="text-xs text-muted-foreground">{current.note}</p> : null}
            </>
          ) : (
            <p className="text-sm text-accent">{data?.rateError || "No exchange rate is available."}</p>
          )}

          {!data?.sourceConfigured && (
            <p className="flex items-start gap-2 rounded-md bg-accent/10 p-3 text-xs text-accent">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                No daily rate provider is configured. Set <code>EXCHANGE_RATE_API_URL</code> or save a manual
                override before quoting LRD budgets.
              </span>
            </p>
          )}
          {current?.stale && (
            <p className="flex items-start gap-2 rounded-md bg-accent/10 p-3 text-xs text-accent">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                The live provider could not be reached recently. Customers will see a stale-rate warning instead
                of a silently outdated conversion.
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Set manual override</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 sm:grid-cols-[180px_1fr_auto] sm:items-end" onSubmit={saveOverride}>
            <div className="space-y-2">
              <Label htmlFor="exchange-rate">Rate</Label>
              <Input
                id="exchange-rate"
                type="number"
                min="1"
                max="1000"
                step="0.01"
                required
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                placeholder="e.g. 180.50"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exchange-note">Reason</Label>
              <Input
                id="exchange-note"
                maxLength={300}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Why this override is needed"
              />
            </div>
            <Button type="submit" disabled={saving || !rate}>
              {saving ? "Saving…" : "Save override"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Rate history</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rate</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Fetched</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.history || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No rate history yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data.history.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="tabular-nums">{Number(row.rate).toFixed(2)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <span>{row.source}</span>
                            {row.isOverride ? <Badge variant="outline">override</Badge> : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(row.fetchedAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle>Recent admin audit</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={load} aria-label="Refresh rates and audit log">
              <RefreshCw className="h-4 w-4" aria-hidden />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Action</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No admin actions recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-mono text-xs">{log.action}</TableCell>
                        <TableCell className="text-xs">{log.actorEmail || "System"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
