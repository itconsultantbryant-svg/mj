import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

const schema = z.object({
  newPassword: z.string().min(8).max(200).optional(),
});

function generatePassword() {
  return `MJ-${crypto.randomBytes(6).toString("base64url")}`;
}

export async function POST(request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const seller = await prisma.seller.findUnique({
    where: { id: params.id },
    select: { id: true, email: true, shopName: true },
  });
  if (!seller) return jsonError("Seller not found", [], 404);

  const password = parsed.data.newPassword?.trim() || generatePassword();
  const hash = await bcrypt.hash(password, 10);
  await prisma.seller.update({ where: { id: params.id }, data: { password: hash } });

  await logActivity({
    adminId: gate.session.user.id,
    action: "seller_password_reset",
    subject: seller.shopName || seller.email,
    meta: { sellerId: seller.id },
  });

  return jsonSuccess({
    reset: true,
    email: seller.email,
    temporaryPassword: parsed.data.newPassword ? undefined : password,
    message: "Password reset. Share the temporary password securely with the seller.",
  });
}
