"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, MapPin, Plus, Save, Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const EMPTY_AREA = { county: "", city: "", area: "", fee: "5", expressFee: "10", etaDays: "1" };

export function DeliverySettingsForm() {
  const [company, setCompany] = useState(null);
  const [coverage, setCoverage] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [area, setArea] = useState(EMPTY_AREA);

  useEffect(() => {
    Promise.all([
      fetch("/api/delivery/company").then((r) => r.json()),
      fetch("/api/delivery/coverage").then((r) => r.json()),
    ])
      .then(([companyJson, coverageJson]) => {
        if (companyJson.success) setCompany(companyJson.data);
        if (coverageJson.success) setCoverage(coverageJson.data?.coverage || []);
      })
      .catch(() => toast.error("Could not load delivery settings"))
      .finally(() => setLoading(false));
  }, []);

  function setField(key, value) {
    setCompany((prev) => ({ ...prev, [key]: value }));
  }

  async function saveCompany(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/delivery/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: company.name,
          phone: company.phone,
          description: company.description,
          address: company.address,
          city: company.city,
          county: company.county,
          standardFee: company.standardFee,
          expressFee: company.expressFee,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not save");
      toast.success("Delivery pricing saved");
    } catch (error) {
      toast.error(error.message || "Could not save pricing");
    } finally {
      setSaving(false);
    }
  }

  async function addArea(e) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch("/api/delivery/coverage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...area,
          fee: Number(area.fee),
          expressFee: area.expressFee === "" ? null : Number(area.expressFee),
          etaDays: Number(area.etaDays),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not add area");
      setCoverage((prev) => [...prev, json.data]);
      setArea(EMPTY_AREA);
      toast.success("Coverage area added");
    } catch (error) {
      toast.error(error.message || "Could not add area");
    } finally {
      setAdding(false);
    }
  }

  async function removeArea(id) {
    if (!window.confirm("Remove this coverage area?")) return;
    const res = await fetch(`/api/delivery/coverage/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      setCoverage((prev) => prev.filter((row) => row.id !== id));
      toast.success("Coverage area removed");
    } else {
      toast.error(json.error || "Could not remove area");
    }
  }

  async function toggleArea(row) {
    const res = await fetch(`/api/delivery/coverage/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    const json = await res.json();
    if (json.success) {
      setCoverage((prev) => prev.map((r) => (r.id === row.id ? json.data : r)));
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading delivery settings…
      </div>
    );
  }
  if (!company) return <p className="text-sm text-muted-foreground">Delivery company profile not found.</p>;

  return (
    <div className="space-y-6">
      <form onSubmit={saveCompany} className="space-y-6">
        <Card>
          <CardHeader className="border-b bg-muted/30">
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="h-4 w-4 text-primary" aria-hidden /> Service pricing
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
              <Label htmlFor="companyName">Company name</Label>
              <Input id="companyName" value={company.name || ""} onChange={(e) => setField("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Dispatch phone</Label>
              <Input id="phone" value={company.phone || ""} onChange={(e) => setField("phone", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="standardFee">Standard fee (USD)</Label>
              <Input
                id="standardFee"
                type="number"
                min="0"
                step="0.01"
                value={company.standardFee ?? 0}
                onChange={(e) => setField("standardFee", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expressFee">Express fee (USD)</Label>
              <Input
                id="expressFee"
                type="number"
                min="0"
                step="0.01"
                value={company.expressFee ?? 0}
                onChange={(e) => setField("expressFee", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">Base city</Label>
              <Input id="city" value={company.city || ""} onChange={(e) => setField("city", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="county">Base county</Label>
              <Input id="county" value={company.county || ""} onChange={(e) => setField("county", e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="address">Address</Label>
              <Input id="address" value={company.address || ""} onChange={(e) => setField("address", e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="description">About your service</Label>
              <textarea
                id="description"
                rows={3}
                value={company.description || ""}
                onChange={(e) => setField("description", e.target.value)}
                className="flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </CardContent>
        </Card>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Save pricing
        </Button>
      </form>

      <Card>
        <CardHeader className="border-b bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPin className="h-4 w-4 text-primary" aria-hidden /> Coverage areas &amp; price per location
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <form onSubmit={addArea} className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label htmlFor="areaCounty">County *</Label>
              <Input
                id="areaCounty"
                required
                value={area.county}
                onChange={(e) => setArea((a) => ({ ...a, county: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="areaCity">City</Label>
              <Input id="areaCity" value={area.city} onChange={(e) => setArea((a) => ({ ...a, city: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="areaArea">Area / community</Label>
              <Input id="areaArea" value={area.area} onChange={(e) => setArea((a) => ({ ...a, area: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="areaFee">Fee (USD)</Label>
              <Input
                id="areaFee"
                type="number"
                min="0"
                step="0.01"
                value={area.fee}
                onChange={(e) => setArea((a) => ({ ...a, fee: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="areaEta">ETA (days)</Label>
              <Input
                id="areaEta"
                type="number"
                min="0"
                value={area.etaDays}
                onChange={(e) => setArea((a) => ({ ...a, etaDays: e.target.value }))}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={adding}>
                {adding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Add area
              </Button>
            </div>
          </form>

          {coverage.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No coverage areas yet. Add the counties, cities, or communities you deliver to.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">County</th>
                    <th className="px-3 py-2">City / area</th>
                    <th className="px-3 py-2 text-right">Fee</th>
                    <th className="px-3 py-2 text-right">ETA</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="px-3 py-2 font-medium">{row.county}</td>
                      <td className="px-3 py-2 text-muted-foreground">{[row.city, row.area].filter(Boolean).join(" · ") || "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums">${Number(row.fee).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.etaDays}d</td>
                      <td className="px-3 py-2">
                        <button type="button" onClick={() => toggleArea(row)}>
                          <Badge variant={row.isActive ? "secondary" : "outline"}>
                            {row.isActive ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeArea(row.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
