import { ExchangeRatesManager } from "@/components/admin/exchange-rates-manager";

export const metadata = { title: "Exchange rates" };

export default function AdminExchangeRatesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Exchange rates</h1>
        <p className="text-sm text-muted-foreground">
          USD/LRD source, stale-rate handling, manual overrides, and audited changes.
        </p>
      </div>
      <ExchangeRatesManager />
    </div>
  );
}
