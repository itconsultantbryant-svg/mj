import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SupportCenter } from "@/components/customer/support-center";

export const dynamic = "force-dynamic";

export const metadata = { title: "Support" };

export default async function CustomerSupportPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const orders = await prisma.order.findMany({
    where: { customerId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, code: true, total: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Support center</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Report a problem with an order, payment, merchant, or refund. Every ticket gets a
          reference number and stays auditable from report to resolution.
        </p>
      </div>
      <SupportCenter orders={orders} />
    </div>
  );
}
