import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CheckoutWizard } from "@/components/storefront/checkout-wizard";

export const dynamic = "force-dynamic";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "customer") {
    redirect("/login?role=customer&callbackUrl=%2Fcheckout");
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <CheckoutWizard />
    </div>
  );
}
