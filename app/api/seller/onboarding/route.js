import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { getSellerAccess } from "@/lib/seller-access";

export const dynamic = "force-dynamic";

const schema = z.object({
  businessDetails: z.string().min(20).max(4000),
  businessAddress: z.string().min(5).max(500),
  businessCategories: z.string().min(2).max(500),
  shopName: z.string().min(2).max(200).optional(),
  shopCity: z.string().max(100).optional().nullable(),
  shopCounty: z.string().max(100).optional().nullable(),
  shopCountry: z.string().max(100).optional().nullable(),
  acceptTerms: z.literal(true),
  acceptCommission: z.literal(true),
  acceptPayment: z.literal(true),
});

export async function GET() {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const seller = await prisma.seller.findUnique({
    where: { id: gate.session.user.id },
    select: {
      id: true,
      shopName: true,
      shopCity: true,
      shopCounty: true,
      shopCountry: true,
      businessDetails: true,
      businessAddress: true,
      businessCategories: true,
      verificationStatus: true,
      rejectionReason: true,
      onboardingSubmittedAt: true,
      isShopActive: true,
      termsAcceptedAt: true,
      commissionPolicyAcceptedAt: true,
      paymentPolicyAcceptedAt: true,
    },
  });
  if (!seller) return jsonError("Seller not found", [], 404);
  return jsonSuccess({ seller, access: getSellerAccess(seller) });
}

export async function POST(request) {
  try {
    const gate = await requireSessionRoles(["seller"]);
    if (!gate.ok) return gate.response;

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const existing = await prisma.seller.findUnique({
      where: { id: gate.session.user.id },
      select: { verificationStatus: true },
    });
    if (!existing) return jsonError("Seller not found", [], 404);

    const now = new Date();
    const alreadyApproved = existing.verificationStatus === "approved";
    const updated = await prisma.seller.update({
      where: { id: gate.session.user.id },
      data: {
        businessDetails: parsed.data.businessDetails.trim(),
        businessAddress: parsed.data.businessAddress.trim(),
        businessCategories: parsed.data.businessCategories.trim(),
        ...(parsed.data.shopName ? { shopName: parsed.data.shopName.trim() } : {}),
        ...(parsed.data.shopCity !== undefined ? { shopCity: parsed.data.shopCity?.trim() || null } : {}),
        ...(parsed.data.shopCounty !== undefined ? { shopCounty: parsed.data.shopCounty?.trim() || null } : {}),
        ...(parsed.data.shopCountry !== undefined ? { shopCountry: parsed.data.shopCountry?.trim() || null } : {}),
        termsAcceptedAt: now,
        commissionPolicyAcceptedAt: now,
        paymentPolicyAcceptedAt: now,
        onboardingSubmittedAt: now,
        verificationStatus: alreadyApproved ? "approved" : "pending",
        isShopActive: alreadyApproved,
        rejectionReason: null,
      },
      select: {
        id: true,
        shopName: true,
        verificationStatus: true,
        onboardingSubmittedAt: true,
        isShopActive: true,
      },
    });

    return jsonSuccess({
      seller: updated,
      access: getSellerAccess(updated),
      message: alreadyApproved
        ? "Business details updated."
        : "Business details submitted. An admin will review your shop.",
    });
  } catch (error) {
    console.error("[seller/onboarding]", error);
    return jsonError("Could not submit business details", [], 500);
  }
}
