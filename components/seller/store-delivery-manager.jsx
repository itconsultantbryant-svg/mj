"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, MapPin, Plus, Trash2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LIBERIA_COUNTIES } from "@/lib/liberia-locations";

const EMPTY = {
  name: "",
  phone: "",
  county: "Montserrado",
  city: "",
  area: "",
  fee: "5",
  expressFee: "10",
  etaDays: "1",
};

/**
 * Seller-owned delivery services. Fees entered here are charged to customers
 * who choose this option, and the delivery amount is credited to the seller's
 * wallet after payment.
 */
export function StoreDeliveryManager() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(EMPTY);

  async function load() {
    try {
      const res = await fetch("/api/seller/delivery-services", { cache: "no-store" });
      const json = await res.json();
      if (json.success) setServices(json.data.services || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(event) {
    event.preventDefault();
    if (!draft.name.trim() || !draft.county.trim()) {
      toast.error("Add a name and county for this delivery service");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/seller/delivery-services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          phone: draft.phone || null,
          county: draft.county,
          city: draft.city || null,
          area: draft.area || null,
          fee: Number(draft.fee || 0),
          expressFee: draft.expressFee === "" ? null : Number(draft.expressFee),
          etaDays: Number(draft.etaDays || 1),
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || json.message || "Could not save");
      setDraft(EMPTY);
      toast.success("Delivery service added");
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save delivery service");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("Remove this delivery service?")) return;
    try {
      const res = await fetch(`/api/seller/delivery-services/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not remove");
      toast.success(json.data?.deactivated ? "Delivery service deactivated" : "Delivery service removed");
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove delivery service");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Truck className="h-5 w-5 text-primary" aria-hidden />
          Your delivery service
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Add the areas you deliver to and set the price per location. Buyers in
          those areas can choose your delivery at checkout, and the delivery
          amount is paid into your wallet.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={add} className="space-y-3 rounded-xl border bg-muted/20 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sd-name">Service name</Label>
              <Input
                id="sd-name"
                placeholder="e.g. Style Hub Express"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-phone">Dispatch phone</Label>
              <Input
                id="sd-phone"
                placeholder="+231…"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-county">County</Label>
              <select
                id="sd-county"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={draft.county}
                onChange={(e) => setDraft({ ...draft, county: e.target.value })}
              >
                {LIBERIA_COUNTIES.map((entry) => (
                  <option key={entry.county} value={entry.county}>
                    {entry.county}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-city">City / town</Label>
              <Input
                id="sd-city"
                placeholder="e.g. Monrovia"
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-area">Community / area (optional)</Label>
              <Input
                id="sd-area"
                placeholder="e.g. Sinkor"
                value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-eta">Delivery time (days)</Label>
              <Input
                id="sd-eta"
                type="number"
                min="0"
                max="60"
                value={draft.etaDays}
                onChange={(e) => setDraft({ ...draft, etaDays: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-fee">Standard fee (USD)</Label>
              <Input
                id="sd-fee"
                type="number"
                min="0"
                step="0.01"
                value={draft.fee}
                onChange={(e) => setDraft({ ...draft, fee: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sd-express">Express fee (USD)</Label>
              <Input
                id="sd-express"
                type="number"
                min="0"
                step="0.01"
                value={draft.expressFee}
                onChange={(e) => setDraft({ ...draft, expressFee: e.target.value })}
              />
            </div>
          </div>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Add delivery location
          </Button>
        </form>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading your delivery areas…</p>
        ) : services.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No delivery areas yet. Add one above so buyers can choose your own delivery.
          </p>
        ) : (
          <div className="space-y-2">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <MapPin className="h-4 w-4 text-primary" aria-hidden />
                    {service.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[service.area, service.city, service.county].filter(Boolean).join(", ")} · Standard $
                    {Number(service.fee || 0).toFixed(2)}
                    {service.expressFee != null
                      ? ` · Express $${Number(service.expressFee).toFixed(2)}`
                      : ""}{" "}
                    · {service.etaDays} day{service.etaDays === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={service.isActive ? "secondary" : "outline"}>
                    {service.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${service.name}`}
                    onClick={() => remove(service.id)}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
