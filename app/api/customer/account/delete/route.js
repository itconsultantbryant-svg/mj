import bcrypt from "bcryptjs";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(200) });

/**
 * Self-service customer account deletion: verifies the password, then
 * anonymizes personal data and disables the account (order/payment
 * history is retained for legal and accounting records).
 */
export async function POST(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter your current password", [], 422);

  const customer = await prisma.customer.findUnique({
    where: { id: gate.session.user.id },
    select: { id: true, password: true },
  });
  if (!customer) return jsonError("Account not found", [], 404);

  if (customer.password) {
    const ok = await bcrypt.compare(parsed.data.password, customer.password);
    if (!ok) return jsonError("Incorrect password", [], 401);
  }

  const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      email: `deleted-${customer.id}@deleted.marketjunction.local`,
      name: "Deleted user",
      phone: null,
      avatar: null,
      password: randomHash,
      isActive: false,
      emailVerifiedAt: null,
    },
  });

  return jsonSuccess({ deleted: true });
}
