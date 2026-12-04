"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Pencil, RefreshCw, Search, Store, Trash2, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

const STATUS_TABS = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Declined" },
];

export function AdminSellersManager() {
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [temporary, setTemporary] = useState(null);

  const load = useCallback(async (term = "", filter = "") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/sellers?q=${encodeURIComponent(term)}&status=${filter}&perPage=100`);
      const json = await res.json();
      if (json.success) setSellers(json.data.sellers || []);
      else toast.error(json.error || "Could not load sellers");
    } catch {
      toast.error("Could not load sellers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function patchSeller(id, data, successMessage) {
    const res = await fetch(`/api/admin/sellers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || "Could not update seller");
    toast.success(successMessage);
    load(q, status);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await patchSeller(
        editing.id,
        {
          name: editing.name,
          email: editing.email,
          phone: editing.phone,
          shopName: editing.shopName,
          commissionRate: editing.commissionRate,
          isActive: editing.isActive,
          isShopActive: editing.isShopActive,
        },
        "Seller updated",
      );
      setEditing(null);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function decide(seller, action) {
    const rejectionReason =
      action === "rejected"
        ? window.prompt("Reason for declining this shop (optional):") || "Application declined"
        : undefined;
    try {
      await patchSeller(
        seller.id,
        { verificationStatus: action, ...(rejectionReason ? { rejectionReason } : {}) },
        action === "approved" ? "Shop approved — seller can now upload products" : "Shop declined",
      );
    } catch (error) {
      toast.error(error.message);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/sellers/${resetFor.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPassword ? { newPassword } : {}),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not reset password");
      setTemporary({ email: json.data.email, password: json.data.temporaryPassword });
      setResetFor(null);
      setNewPassword("");
      toast.success("Password reset");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(seller) {
    if (!window.confirm(`Delete ${seller.shopName || seller.name}? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/sellers/${seller.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      toast.success(json.data?.message || "Seller deleted");
      load(q, status);
    } else {
      toast.error(json.error || "Could not delete seller");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sellers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review shop applications, approve or decline, edit accounts, reset passwords, and remove sellers.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q, status);
          }}
          className="flex w-full max-w-sm items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search seller, shop, email"
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            size="sm"
            variant={status === tab.key ? "default" : "outline"}
            onClick={() => {
              setStatus(tab.key);
              load(q, tab.key);
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Seller / shop</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3 text-right">Products</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </td>
                  </tr>
                ) : sellers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No sellers found.
                    </td>
                  </tr>
                ) : (
                  sellers.map((seller) => (
                    <tr key={seller.id} className="border-t align-top hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-medium">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <Store className="h-4 w-4" />
                          </span>
                          <div>
                            <div>{seller.shopName || seller.name}</div>
                            <div className="text-xs font-normal text-muted-foreground">{seller.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[220px] truncate">{seller.email}</div>
                        {seller.phone ? <div className="text-xs text-muted-foreground">{seller.phone}</div> : null}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{seller._count?.products ?? 0}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className="capitalize">
                            {seller.verificationStatus || "pending"}
                          </Badge>
                          {seller.onboardingSubmittedAt ? (
                            <Badge variant="secondary">Details submitted</Badge>
                          ) : (
                            <Badge variant="outline">Setup incomplete</Badge>
                          )}
                          {seller.isShopActive ? <Badge variant="secondary">Shop open</Badge> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1">
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/admin/sellers/${seller.id}`}>Review</Link>
                          </Button>
                          {seller.verificationStatus !== "approved" ? (
                            <Button size="sm" variant="ghost" onClick={() => decide(seller, "approved")} aria-label="Approve">
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            </Button>
                          ) : null}
                          {seller.verificationStatus !== "rejected" ? (
                            <Button size="sm" variant="ghost" onClick={() => decide(seller, "rejected")} aria-label="Decline">
                              <XCircle className="h-4 w-4 text-destructive" />
                            </Button>
                          ) : null}
                          <Button size="sm" variant="ghost" onClick={() => setEditing({ ...seller })} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setResetFor(seller)} aria-label="Reset password">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => remove(seller)} aria-label="Delete">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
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

      {editing ? (
        <Modal title="Edit seller" onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="seller-name">Contact name</Label>
                <Input id="seller-name" value={editing.name} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seller-shop">Shop name</Label>
                <Input id="seller-shop" value={editing.shopName || ""} onChange={(e) => setEditing((s) => ({ ...s, shopName: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seller-email">Email</Label>
                <Input id="seller-email" type="email" value={editing.email} onChange={(e) => setEditing((s) => ({ ...s, email: e.target.value }))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seller-phone">Phone</Label>
                <Input id="seller-phone" value={editing.phone || ""} onChange={(e) => setEditing((s) => ({ ...s, phone: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seller-commission">Commission %</Label>
                <Input
                  id="seller-commission"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={editing.commissionRate ?? 10}
                  onChange={(e) => setEditing((s) => ({ ...s, commissionRate: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.isActive)} onChange={(e) => setEditing((s) => ({ ...s, isActive: e.target.checked }))} />
                Account active
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.isShopActive)} onChange={(e) => setEditing((s) => ({ ...s, isShopActive: e.target.checked }))} />
                Shop open
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {resetFor ? (
        <Modal title={`Reset password — ${resetFor.shopName || resetFor.name}`} onClose={() => setResetFor(null)}>
          <form onSubmit={resetPassword} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Leave blank to generate a temporary password. Share it securely with the seller.
            </p>
            <div className="space-y-2">
              <Label htmlFor="seller-reset">New password (optional)</Label>
              <Input
                id="seller-reset"
                type="text"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetFor(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Resetting…" : "Reset password"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {temporary ? (
        <Modal title="Temporary password" onClose={() => setTemporary(null)}>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Share these details securely with the seller.</p>
            <div className="rounded-lg bg-muted p-3 font-mono text-sm">
              <div>{temporary.email}</div>
              <div className="mt-1 font-bold">{temporary.password}</div>
            </div>
            <Button type="button" onClick={() => setTemporary(null)}>Done</Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
