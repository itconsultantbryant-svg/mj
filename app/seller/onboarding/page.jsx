import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSellerAccess } from "@/lib/seller-access";
import { SellerOnboardingForm } from "@/components/seller/seller-onboarding-form";
import { StoreDeliveryManager } from "@/components/seller/store-delivery-manager";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";
export const metadata = { title: "Business details" };

export default async function SellerOnboardingPage() {
  const session = await auth();
  if (session?.user?.role !== "seller") redirect("/login?role=seller");

  const seller = await prisma.seller.findUnique({ where: { id: session.user.id } });
  if (!seller) redirect("/login?role=seller");

  const access = getSellerAccess(seller);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">Complete your seller setup</h1>
          <Badge variant={access.approved ? "secondary" : "outline"} className="capitalize">
            {access.status}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Submit your business details and policies. Once an admin approves your shop, product uploads and
          the full seller dashboard unlock automatically.
        </p>
      </div>

      {access.approved ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-semibold">Your shop is approved.</p>
          <p className="mt-1 text-green-800">
            You can publish products from the seller dashboard. Updating details below keeps your approval.
          </p>
        </div>
      ) : access.onboardingSubmitted ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Your details are under review.</p>
          <p className="mt-1 text-amber-800">
            Product uploads stay locked until an admin approves your shop. You can update and resubmit below.
          </p>
        </div>
      ) : null}

      <SellerOnboardingForm seller={seller} access={access} />
      <StoreDeliveryManager />
    </div>
  );
}
