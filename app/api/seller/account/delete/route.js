import bcrypt from "bcryptjs";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(200) });

/**
 * Self-service seller account deletion: verifies the password, then
 * anonymizes the seller/shop and disables the account and shop.
 * Order/payment history is retained for legal records.
 */
export async function POST(request) {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter your current password", [], 422);

  const seller = await prisma.seller.findUnique({
    where: { id: gate.session.user.id },
    select: { id: true, password: true },
  });
  if (!seller) return jsonError("Account not found", [], 404);

  if (seller.password) {
    const ok = await bcrypt.compare(parsed.data.password, seller.password);
    if (!ok) return jsonError("Incorrect password", [], 401);
  }

  const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
  await prisma.seller.update({
    where: { id: seller.id },
    data: {
      email: `deleted-${seller.id}@deleted.marketjunction.local`,
      name: "Deleted seller",
      shopName: "Deleted shop",
      phone: null,
      shopLogo: null,
      shopBanner: null,
      password: randomHash,
      isActive: false,
      isShopActive: false,
    },
  });

  return jsonSuccess({ deleted: true });
}
