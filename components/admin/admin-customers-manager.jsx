"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, RefreshCw, Search, ShieldCheck, ShieldOff, Trash2, UserRound, X } from "lucide-react";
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

export function AdminCustomersManager() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [temporary, setTemporary] = useState(null);

  const load = useCallback(async (term = "") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(term)}&perPage=100`);
      const json = await res.json();
      if (json.success) setCustomers(json.data.customers || []);
      else toast.error(json.error || "Could not load customers");
    } catch {
      toast.error("Could not load customers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveEdit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editing.name,
          email: editing.email,
          phone: editing.phone,
          isActive: editing.isActive,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not update");
      toast.success("Customer updated");
      setEditing(null);
      load(q);
    } catch (error) {
      toast.error(error.message || "Could not update customer");
    } finally {
      setSaving(false);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${resetFor.id}/reset-password`, {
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
      toast.error(error.message || "Could not reset password");
    } finally {
      setSaving(false);
    }
  }

  async function toggleVerified(customer) {
    const next = !customer.emailVerifiedAt;
    if (
      !next &&
      !window.confirm(`Remove verification from ${customer.name}? They will not be able to sign in until verified again.`)
    ) {
      return;
    }
    const res = await fetch(`/api/admin/customers/${customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailVerified: next }),
    });
    const json = await res.json();
    if (json.success) {
      toast.success(next ? "Customer verified" : "Verification removed");
      load(q);
    } else {
      toast.error(json.error || "Could not update verification");
    }
  }

  async function remove(customer) {
    if (!window.confirm(`Delete ${customer.name}? This cannot be undone.`)) return;
    const res = await fetch(`/api/admin/customers/${customer.id}`, { method: "DELETE" });
    const json = await res.json();
    if (json.success) {
      toast.success(json.data?.message || "Customer deleted");
      load(q);
    } else {
      toast.error(json.error || "Could not delete customer");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View, edit, reset passwords, or remove customer accounts.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q);
          }}
          className="flex w-full max-w-sm items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, email, phone"
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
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
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((customer) => (
                    <tr key={customer.id} className="border-t hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 font-medium">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <UserRound className="h-4 w-4" />
                          </span>
                          {customer.name}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="max-w-[220px] truncate">{customer.email}</div>
                        {customer.phone ? (
                          <div className="text-xs text-muted-foreground">{customer.phone}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{customer._count?.orders ?? 0}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={customer.isActive ? "secondary" : "outline"}>
                            {customer.isActive ? "Active" : "Inactive"}
                          </Badge>
                          <Badge variant="outline">
                            {customer.emailVerifiedAt ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {new Date(customer.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => setEditing({ ...customer })} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleVerified(customer)}
                            aria-label={customer.emailVerifiedAt ? "Remove verification" : "Verify customer"}
                            title={customer.emailVerifiedAt ? "Remove verification" : "Verify customer manually"}
                          >
                            {customer.emailVerifiedAt ? (
                              <ShieldOff className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ShieldCheck className="h-4 w-4 text-emerald-600" />
                            )}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setResetFor(customer)} aria-label="Reset password">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => remove(customer)} aria-label="Delete">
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
        <Modal title="Edit customer" onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input id="edit-name" value={editing.name} onChange={(e) => setEditing((c) => ({ ...c, name: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input id="edit-email" type="email" value={editing.email} onChange={(e) => setEditing((c) => ({ ...c, email: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input id="edit-phone" value={editing.phone || ""} onChange={(e) => setEditing((c) => ({ ...c, phone: e.target.value }))} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(editing.isActive)}
                onChange={(e) => setEditing((c) => ({ ...c, isActive: e.target.checked }))}
              />
              Account active
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
            </div>
          </form>
        </Modal>
      ) : null}

      {resetFor ? (
        <Modal title={`Reset password — ${resetFor.name}`} onClose={() => setResetFor(null)}>
          <form onSubmit={resetPassword} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Leave blank to generate a temporary password. Share it securely with the customer.
            </p>
            <div className="space-y-2">
              <Label htmlFor="reset-password">New password (optional)</Label>
              <Input
                id="reset-password"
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
            <p className="text-sm text-muted-foreground">Share these details securely with the customer.</p>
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
