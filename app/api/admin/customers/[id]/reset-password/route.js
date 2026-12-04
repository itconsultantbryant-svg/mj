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

  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
    select: { id: true, email: true },
  });
  if (!customer) return jsonError("Customer not found", [], 404);

  const password = parsed.data.newPassword?.trim() || generatePassword();
  const hash = await bcrypt.hash(password, 12);
  await prisma.customer.update({ where: { id: params.id }, data: { password: hash } });

  await logActivity({
    adminId: gate.session.user.id,
    action: "customer_password_reset",
    subject: customer.email,
    meta: { customerId: customer.id },
  });

  return jsonSuccess({
    reset: true,
    email: customer.email,
    temporaryPassword: parsed.data.newPassword ? undefined : password,
    message: "Password reset. Share the temporary password securely with the customer.",
  });
}
