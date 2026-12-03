import { auth } from "@/lib/auth";
import { FinanceManager } from "@/components/admin/finance-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Finance & reconciliation" };

export default async function AdminFinancePage() {
  await auth();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Finance &amp; reconciliation</h1>
        <p className="text-sm text-muted-foreground">
          Invoices, receipts, refunds, and delivery-fee-on-arrival records. Changes here are audit-only.
        </p>
      </div>
      <FinanceManager />
    </div>
  );
}
