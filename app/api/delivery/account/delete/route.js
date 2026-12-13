import bcrypt from "bcryptjs";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({ password: z.string().min(1).max(200) });

/**
 * Self-service delivery company account deletion: verifies the password,
 * then anonymizes the company and disables the account.
 */
export async function POST(request) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter your current password", [], 422);

  const company = await prisma.deliveryCompany.findUnique({
    where: { id: gate.session.user.id },
    select: { id: true, password: true },
  });
  if (!company) return jsonError("Account not found", [], 404);

  const ok = await bcrypt.compare(parsed.data.password, company.password);
  if (!ok) return jsonError("Incorrect password", [], 401);

  const randomHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);
  await prisma.deliveryCompany.update({
    where: { id: company.id },
    data: {
      email: `deleted-${company.id}@deleted.marketjunction.local`,
      name: "Deleted company",
      phone: null,
      logo: null,
      password: randomHash,
      isActive: false,
    },
  });

  return jsonSuccess({ deleted: true });
}
