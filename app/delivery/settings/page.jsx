import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { DeliverySettingsForm } from "@/components/delivery/delivery-settings-form";
import { DeleteAccountButton } from "@/components/auth/delete-account-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delivery settings" };

export default async function DeliverySettingsPage() {
  const session = await auth();
  if (session?.user?.role !== "delivery") redirect("/login?role=delivery");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Delivery settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set your service prices and the counties, cities, and communities you cover.
        </p>
      </div>
      <DeliverySettingsForm />
      <DeleteAccountButton endpoint="/api/delivery/account/delete" accountLabel="delivery account" />
    </div>
  );
}
