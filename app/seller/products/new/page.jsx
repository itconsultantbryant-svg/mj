import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProductEditorForm } from "@/components/product/product-editor-form";
import { defaultProductFormValues } from "@/lib/product-form-defaults";
import { getSellerAccess } from "@/lib/seller-access";

export const dynamic = "force-dynamic";

export const metadata = { title: "New product" };

export default async function SellerNewProductPage() {
  const session = await auth();
  const seller = session?.user?.id
    ? await prisma.seller.findUnique({
        where: { id: session.user.id },
        select: { verificationStatus: true, isShopActive: true, onboardingSubmittedAt: true },
      })
    : null;
  const access = getSellerAccess(seller);
  if (!access.approved) redirect("/seller/onboarding");
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New product</h1>
        <p className="text-sm text-muted-foreground">Create a listing for your shop.</p>
      </div>
      <ProductEditorForm
        mode="create"
        isAdmin={false}
        listHref="/seller/products"
        categories={categories}
        brands={brands}
        initialValues={defaultProductFormValues()}
      />
    </div>
  );
}
