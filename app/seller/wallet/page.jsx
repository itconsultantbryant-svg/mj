import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SellerPayoutRequest } from "@/components/seller/seller-payout-request";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wallet" };

export default async function SellerWalletPage() {
  const session = await auth();
  const sellerId = session?.user?.id;
  if (!sellerId) redirect("/seller/login");

  const [seller, payouts, ledger, minSetting] = await Promise.all([
    prisma.seller.findUnique({
      where: { id: sellerId },
      select: { walletBalance: true, totalEarnings: true, phone: true },
    }),
    prisma.payout.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.walletTransaction.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
    prisma.setting.findUnique({ where: { key: "min_payout_amount" } }),
  ]);

  const minPayout = Number(minSetting?.value ?? "20");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Wallet</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Product sales and delivery earnings, plus withdrawals to mobile money.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/seller/payouts">Withdrawal history</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="border-primary/15 bg-gradient-to-br from-primary/5 to-accent/5">
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Wallet balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums text-primary">
              ${(seller?.walletBalance ?? 0).toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Total sales earnings (all time)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums">${(seller?.totalEarnings ?? 0).toFixed(2)}</p>
          </CardContent>
        </Card>
      </div>

      <SellerPayoutRequest
        walletBalance={seller?.walletBalance ?? 0}
        minPayout={minPayout}
        phone={seller?.phone || ""}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent wallet activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ledger.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    No wallet activity yet.
                  </TableCell>
                </TableRow>
              ) : (
                ledger.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-sm">{entry.description || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {entry.type.replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={`text-right font-medium tabular-nums ${
                        entry.amount < 0 ? "text-destructive" : "text-emerald-600"
                      }`}
                    >
                      {entry.amount < 0 ? "-" : "+"}${Math.abs(entry.amount).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      ${Number(entry.balance || 0).toFixed(2)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Withdrawals</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Fee</TableHead>
                <TableHead className="text-right">Received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payouts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No withdrawals yet.
                  </TableCell>
                </TableRow>
              ) : (
                payouts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="capitalize">
                      {p.method === "orange_money" ? "Orange Money" : p.method === "mtn_mobile_money" ? "MTN MoMo" : p.method}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">${p.amount.toFixed(2)}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      ${Number(p.feeAmount || 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      ${Number(p.netAmount ?? p.amount).toFixed(2)}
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
