import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(60).optional().nullable(),
  shopName: z.string().min(1).max(200).optional(),
  commissionRate: z.coerce.number().min(0).max(100).optional(),
  isActive: z.boolean().optional(),
  isShopActive: z.boolean().optional(),
  verificationStatus: z.enum(["pending", "approved", "rejected"]).optional(),
  rejectionReason: z.string().max(500).optional().nullable(),
});

export async function GET(_request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;
  const seller = await prisma.seller.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      shopName: true,
      shopSlug: true,
      shopDescription: true,
      businessDetails: true,
      businessAddress: true,
      businessCategories: true,
      verificationStatus: true,
      rejectionReason: true,
      onboardingSubmittedAt: true,
      accountVerifiedAt: true,
      isActive: true,
      isShopActive: true,
      commissionRate: true,
      totalEarnings: true,
      totalOrders: true,
      createdAt: true,
      _count: { select: { products: true } },
    },
  });
  if (!seller) return jsonError("Seller not found", [], 404);
  return jsonSuccess(seller);
}

export async function PATCH(request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const data = parsed.data;
  const update = {
    ...(data.name !== undefined ? { name: data.name.trim() } : {}),
    ...(data.email !== undefined ? { email: data.email.toLowerCase().trim() } : {}),
    ...(data.phone !== undefined ? { phone: data.phone?.trim() || null } : {}),
    ...(data.shopName !== undefined ? { shopName: data.shopName.trim() } : {}),
    ...(data.commissionRate !== undefined ? { commissionRate: data.commissionRate } : {}),
    ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    ...(data.isShopActive !== undefined ? { isShopActive: data.isShopActive } : {}),
    ...(data.rejectionReason !== undefined ? { rejectionReason: data.rejectionReason?.trim() || null } : {}),
  };

  if (data.verificationStatus) {
    update.verificationStatus = data.verificationStatus;
    if (data.verificationStatus === "approved") {
      update.verifiedAt = new Date();
      update.isShopActive = true;
      update.rejectionReason = null;
    } else if (data.verificationStatus === "rejected") {
      update.verifiedAt = null;
      update.isShopActive = false;
      update.rejectionReason = data.rejectionReason?.trim() || "Application declined";
    }
  }

  try {
    const updated = await prisma.seller.update({
      where: { id: params.id },
      data: update,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        shopName: true,
        commissionRate: true,
        isActive: true,
        isShopActive: true,
        verificationStatus: true,
        rejectionReason: true,
      },
    });
    await logActivity({
      adminId: gate.session.user.id,
      action: "seller_update",
      subject: updated.shopName || updated.email,
      meta: { sellerId: updated.id },
    });
    return jsonSuccess(updated);
  } catch (error) {
    if (error?.code === "P2002") return jsonError("That email or shop name is already in use", [], 409);
    console.error("[admin/sellers/:id PATCH]", error);
    return jsonError("Could not update seller", [], 500);
  }
}

export async function DELETE(_request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const seller = await prisma.seller.findUnique({
    where: { id: params.id },
    select: { id: true, email: true, shopName: true },
  });
  if (!seller) return jsonError("Seller not found", [], 404);

  try {
    await prisma.seller.delete({ where: { id: params.id } });
    await logActivity({
      adminId: gate.session.user.id,
      action: "seller_delete",
      subject: seller.shopName || seller.email,
      meta: { sellerId: seller.id },
    });
    return jsonSuccess({ deleted: true });
  } catch (error) {
    if (error?.code === "P2003" || error?.code === "P2014") {
      await prisma.seller.update({
        where: { id: params.id },
        data: { isActive: false, isShopActive: false },
      });
      return jsonSuccess({
        deactivated: true,
        message: "This seller has orders or payouts, so the account was deactivated instead of deleted.",
      });
    }
    console.error("[admin/sellers/:id DELETE]", error);
    return jsonError("Could not delete seller", [], 500);
  }
}
