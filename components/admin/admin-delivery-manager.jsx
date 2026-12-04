"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, Plus, Truck, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const EMPTY = {
  name: "",
  email: "",
  password: "",
  phone: "",
  city: "Monrovia",
  county: "Montserrado",
  address: "",
  standardFee: "5",
  expressFee: "10",
  autoApprove: true,
};

export function AdminDeliveryManager() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState(EMPTY);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/delivery-companies");
      const json = await res.json();
      if (json.success) setCompanies(json.data.companies || []);
      else toast.error(json.error || "Could not load delivery companies");
    } catch {
      toast.error("Could not load delivery companies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function setField(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function create(e) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/admin/delivery-companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          standardFee: Number(values.standardFee),
          expressFee: Number(values.expressFee),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not create company");
      setCredentials(json.data.login);
      setValues(EMPTY);
      toast.success("Delivery company created");
      load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCreating(false);
    }
  }

  async function verify(company, action) {
    const res = await fetch(`/api/admin/delivery-companies/${company.id}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const json = await res.json();
    if (json.success) {
      toast.success(action === "approve" ? "Company approved" : "Company declined");
      load();
    } else {
      toast.error(json.error || "Could not update company");
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    await navigator.clipboard?.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`);
    toast.success("Login details copied");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Delivery companies</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create delivery partner accounts with login details, then let them manage their own pricing and coverage.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4 text-primary" aria-hidden /> Create a delivery company account
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="dc-name">Company name *</Label>
              <Input id="dc-name" required value={values.name} onChange={(e) => setField("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-email">Login email *</Label>
              <Input id="dc-email" type="email" required value={values.email} onChange={(e) => setField("email", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-password">Password</Label>
              <Input
                id="dc-password"
                type="text"
                minLength={8}
                placeholder="Leave blank to auto-generate"
                value={values.password}
                onChange={(e) => setField("password", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-phone">Phone</Label>
              <Input id="dc-phone" value={values.phone} onChange={(e) => setField("phone", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-city">City</Label>
              <Input id="dc-city" value={values.city} onChange={(e) => setField("city", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-county">County</Label>
              <Input id="dc-county" value={values.county} onChange={(e) => setField("county", e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="dc-address">Address</Label>
              <Input id="dc-address" value={values.address} onChange={(e) => setField("address", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-standard">Standard fee (USD)</Label>
              <Input id="dc-standard" type="number" min="0" step="0.01" value={values.standardFee} onChange={(e) => setField("standardFee", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dc-express">Express fee (USD)</Label>
              <Input id="dc-express" type="number" min="0" step="0.01" value={values.expressFee} onChange={(e) => setField("expressFee", e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-1">
              <input
                type="checkbox"
                checked={values.autoApprove}
                onChange={(e) => setField("autoApprove", e.target.checked)}
                className="h-4 w-4 accent-[#002161]"
              />
              Approve immediately
            </label>
            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={creating}>
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Create delivery account
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {credentials ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-green-900">Delivery login details</p>
              <p className="mt-1 font-mono text-sm text-green-900">
                {credentials.email} · {credentials.password}
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={copyCredentials}>
                <Copy className="mr-2 h-4 w-4" /> Copy
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setCredentials(null)}>
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader className="border-b bg-muted/30">
          <CardTitle className="flex items-center gap-2 text-base">
            <Truck className="h-4 w-4 text-primary" aria-hidden /> Partner accounts
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Login</th>
                  <th className="px-4 py-3 text-right">Fees</th>
                  <th className="px-4 py-3 text-right">Areas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </td>
                  </tr>
                ) : companies.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      No delivery companies yet.
                    </td>
                  </tr>
                ) : (
                  companies.map((company) => (
                    <tr key={company.id} className="border-t">
                      <td className="px-4 py-3">
                        <div className="font-medium">{company.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {[company.city, company.county].filter(Boolean).join(", ") || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[220px] truncate">{company.email}</div>
                        {company.phone ? <div className="text-xs text-muted-foreground">{company.phone}</div> : null}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        ${Number(company.standardFee).toFixed(2)} / ${Number(company.expressFee).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{company._count?.coverage ?? 0}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="capitalize">
                          {company.verificationStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {company.verificationStatus !== "approved" ? (
                            <Button size="sm" variant="ghost" onClick={() => verify(company, "approve")} aria-label="Approve">
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            </Button>
                          ) : null}
                          {company.verificationStatus !== "rejected" ? (
                            <Button size="sm" variant="ghost" onClick={() => verify(company, "reject")} aria-label="Reject">
                              <XCircle className="h-4 w-4 text-destructive" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
