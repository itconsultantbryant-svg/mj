import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getIntegrationStatus } from "@/lib/integrations/status";
import { AssistantSettingsForm } from "@/components/admin/assistant-settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Assistant operations" };

const FAILED_STATUSES = ["failed", "declined", "cancelled", "canceled"];
const SEARCH_EVENTS = [
  "assistant_image_search",
  "product_search",
  "search",
  "assistant_greeting_dismiss",
];

function date(value) {
  return new Date(value).toLocaleString();
}

export default async function AdminAssistantPage() {
  await auth();

  const [paymentMethods, currencies, deliveryCompanies, failedTransactions, failedOrders, searchEvents] =
    await Promise.all([
      prisma.paymentMethod.findMany({ orderBy: { displayName: "asc" } }),
      prisma.currency.findMany({ orderBy: [{ isDefault: "desc" }, { code: "asc" }] }),
      prisma.deliveryCompany.findMany({
        where: { isActive: true, verificationStatus: "approved" },
        orderBy: { name: "asc" },
      }),
      prisma.transaction.findMany({
        where: { status: { in: FAILED_STATUSES } },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.order.findMany({
        where: { paymentStatus: { in: FAILED_STATUSES } },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.userInteraction.findMany({
        where: { eventType: { in: SEARCH_EVENTS } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ]);

  const status = getIntegrationStatus();
  const integrationCards = [
    { key: "assistant", label: "Assistant AI", env: status.assistant.env, configured: status.assistant.configured },
    { key: "imageSearch", label: "Visual similarity", env: status.imageSearch.env, configured: status.imageSearch.configured },
    { key: "exchangeRate", label: "Exchange rate feed", env: status.exchangeRate.env, configured: status.exchangeRate.configured },
    { key: "stripe", label: "Stripe cards", env: status.stripe.env, configured: status.stripe.configured },
    { key: "paypal", label: "PayPal", env: status.paypal.env, configured: status.paypal.configured },
  ];

  const eventCounts = searchEvents.reduce((acc, event) => {
    acc[event.eventType] = (acc[event.eventType] || 0) + 1;
    return acc;
  }, /** @type {Record<string, number>} */ ({}));
  const counties = Array.from(
    new Set(deliveryCompanies.map((company) => company.county).filter(Boolean))
  ).sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assistant operations</h1>
          <p className="text-sm text-muted-foreground">
            Greeting timing, escalation, delivery coverage, payment providers, failures, and search analytics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/settings/exchange-rates" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">
            Exchange rates
          </Link>
          <Link href="/admin/settings/roles" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">
            Roles
          </Link>
          <Link href="/admin/integrations" className="rounded-md border px-3 py-2 text-sm hover:bg-muted">
            Integrations
          </Link>
        </div>
      </div>

      <AssistantSettingsForm />

      <Card>
        <CardHeader>
          <CardTitle>Assistant integrations</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {integrationCards.map((item) => (
            <div key={item.key} className="rounded-md border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{item.label}</p>
                <Badge variant={item.configured ? "secondary" : "outline"}>
                  {item.configured ? "Configured" : "Missing"}
                </Badge>
              </div>
              <p className="mt-2 font-mono text-[10px] text-muted-foreground">{item.env.join(", ")}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Delivery coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{counties.length}</p>
            <p className="text-xs text-muted-foreground">
              {deliveryCompanies.length} approved provider(s) · {counties.join(", ") || "no counties registered"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Payment methods</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{paymentMethods.filter((m) => m.isActive).length}</p>
            <p className="text-xs text-muted-foreground">
              {paymentMethods.filter((m) => m.isSandbox).length} in sandbox mode
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Active currencies</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{currencies.filter((c) => c.isActive).length}</p>
            <p className="text-xs text-muted-foreground">
              {currencies.find((c) => c.isDefault)?.code || "No default"} is the checkout default
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Failed payments</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{failedTransactions.length}</p>
            <p className="text-xs text-muted-foreground">Recent failed attempts requiring follow-up</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Delivery zones and fees</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>County</TableHead>
                    <TableHead className="text-right">Standard</TableHead>
                    <TableHead className="text-right">Express</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliveryCompanies.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No approved delivery companies yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    deliveryCompanies.map((company) => (
                      <TableRow key={company.id}>
                        <TableCell>{company.name}</TableCell>
                        <TableCell>{company.county || "All Liberia"}</TableCell>
                        <TableCell className="text-right tabular-nums">${company.standardFee.toFixed(2)}</TableCell>
                        <TableCell className="text-right tabular-nums">${company.expressFee.toFixed(2)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment providers &amp; currencies</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((method) => (
                <Badge key={method.id} variant={method.isActive ? "secondary" : "outline"}>
                  {method.displayName}
                  {method.isSandbox ? " · sandbox" : ""}
                </Badge>
              ))}
            </div>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="text-right">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currencies.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground">
                        No currencies configured.
                      </TableCell>
                    </TableRow>
                  ) : (
                    currencies.map((currency) => (
                      <TableRow key={currency.id}>
                        <TableCell className="font-mono">{currency.code}</TableCell>
                        <TableCell>{currency.name}</TableCell>
                        <TableCell className="text-right tabular-nums">{currency.exchangeRate}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Failed payments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {failedOrders.length === 0 && failedTransactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground">
                        No failed payments recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    failedOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-mono text-xs">{order.code}</TableCell>
                        <TableCell>{order.paymentMethod}</TableCell>
                        <TableCell>{order.paymentStatus}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{date(order.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            {failedOrders.length === 0 && failedTransactions.length > 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {failedTransactions.length} failed transaction(s) have no linked failed order.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Search analytics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead className="text-right">Count (last 200)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(eventCounts).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center text-muted-foreground">
                        No assistant search events yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    Object.entries(eventCounts).map(([event, count]) => (
                      <TableRow key={event}>
                        <TableCell className="font-mono text-xs">{event}</TableCell>
                        <TableCell className="text-right tabular-nums">{count}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Image-search analytics record constraints and result labels only — never uploaded images or customer media.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
