import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AdminMobileMoneyConfirm } from "@/components/admin/admin-mobile-money-confirm";

export const dynamic = "force-dynamic";

export const metadata = { title: "Platform wallet" };

function money(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
}

function payoutParty(payout) {
  if (payout.seller) {
    return { label: payout.seller.shopName || payout.seller.name || "Seller", kind: "Seller" };
  }
  if (payout.deliveryCompany) {
    return { label: payout.deliveryCompany.name || "Delivery company", kind: "Delivery" };
  }
  return { label: "Unknown", kind: "—" };
}

export default async function AdminWalletPage() {
  await auth();

  const [
    grossRevenue,
    commissionEarning,
    sellerPayout,
    sellerWallets,
    deliveryWallets,
    platformFees,
    recentTransactions,
    checkoutTransactions,
    pendingPayouts,
    completedPayouts,
  ] = await Promise.all([
    prisma.order.aggregate({ where: { paymentStatus: "paid" }, _sum: { total: true } }),
    prisma.orderItem.aggregate({ _sum: { commission: true } }),
    prisma.orderItem.aggregate({ _sum: { sellerEarning: true } }),
    prisma.seller.aggregate({ _sum: { walletBalance: true } }),
    prisma.deliveryCompany.aggregate({ _sum: { walletBalance: true } }),
    prisma.financialRecord.aggregate({
      where: { type: "platform_fee", status: { notIn: ["reversed", "written_off", "failed"] } },
      _sum: { amountCents: true },
    }),
    prisma.walletTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        seller: { select: { name: true, shopName: true } },
        deliveryCompany: { select: { name: true } },
        order: { select: { code: true } },
      },
    }),
    prisma.transaction.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
    prisma.payout.findMany({
      where: { status: { in: ["pending", "processing"] } },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        seller: { select: { name: true, shopName: true } },
        deliveryCompany: { select: { name: true } },
      },
    }),
    prisma.payout.aggregate({
      where: { status: "completed" },
      _sum: { amount: true, feeAmount: true, netAmount: true },
      _count: true,
    }),
  ]);

  const stats = [
    { label: "Gross revenue (paid)", value: money(grossRevenue._sum.total) },
    { label: "Platform commission", value: money(commissionEarning._sum.commission) },
    { label: "Withdrawal fees", value: money((platformFees._sum.amountCents ?? 0) / 100) },
    { label: "Owed to sellers", value: money(sellerPayout._sum.sellerEarning) },
    { label: "Seller wallet balances", value: money(sellerWallets._sum.walletBalance) },
    { label: "Delivery wallet balances", value: money(deliveryWallets._sum.walletBalance) },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform wallet</h1>
        <p className="text-sm text-muted-foreground">
          Revenue, commissions, seller and delivery wallets, and payout flow.
        </p>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-semibold">Mobile money confirmations</h2>
        <p className="text-sm text-muted-foreground">
          Confirm Orange Money / MTN payments until provider webhooks are connected.
        </p>
        <AdminMobileMoneyConfirm />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed payouts</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{completedPayouts._count}</p>
            <p className="text-xs text-muted-foreground">Net paid out {money(completedPayouts._sum.netAmount ?? completedPayouts._sum.amount)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Fees retained</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{money(platformFees._sum.amountCents ? platformFees._sum.amountCents / 100 : 0)}</p>
            <p className="text-xs text-muted-foreground">10% seller withdrawal fee</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Open withdrawals</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">{pendingPayouts.length}</p>
            <p className="text-xs text-muted-foreground">Pending or awaiting provider confirmation</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Withdrawals in progress</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Fee</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingPayouts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">
                    No withdrawals in progress.
                  </TableCell>
                </TableRow>
              ) : (
                pendingPayouts.map((p) => {
                  const party = payoutParty(p);
                  const fee = Number(p.feeAmount) || 0;
                  const net = p.netAmount != null ? Number(p.netAmount) : Number(p.amount) - fee;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{party.label}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{party.kind}</TableCell>
                      <TableCell className="capitalize">{p.method?.replaceAll("_", " ")}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{money(p.amount)}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{money(fee)}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{money(net)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{p.status}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seller &amp; delivery wallet ledger</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Wallet</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Order / reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No wallet movement recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                recentTransactions.map((t) => {
                  const wallet = t.seller
                    ? t.seller.shopName || t.seller.name || "Seller"
                    : t.deliveryCompany
                      ? t.deliveryCompany.name || "Delivery company"
                      : "—";
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(t.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium">{wallet}</TableCell>
                      <TableCell className="capitalize">{t.type?.replaceAll("_", " ")}</TableCell>
                      <TableCell className="max-w-[180px] truncate font-mono text-xs">
                        {t.order?.code || t.reference || "—"}
                      </TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${Number(t.amount) < 0 ? "text-destructive" : ""}`}
                      >
                        {Number(t.amount) < 0 ? "-" : ""}
                        {money(Math.abs(Number(t.amount) || 0))}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {money(t.balance)}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent checkout transactions</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {checkoutTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No transactions recorded.
                  </TableCell>
                </TableRow>
              ) : (
                checkoutTransactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(t.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="capitalize">{t.type?.replaceAll("_", " ")}</TableCell>
                    <TableCell className="capitalize">{t.method?.replaceAll("_", " ")}</TableCell>
                    <TableCell className="max-w-[160px] truncate font-mono text-xs">{t.reference || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(t.amount)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">{t.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

    </div>
  );
}
