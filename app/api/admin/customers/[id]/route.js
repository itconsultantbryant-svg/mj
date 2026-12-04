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
  isActive: z.boolean().optional(),
  // Manual verification fallback for when email/SMS delivery is unavailable.
  emailVerified: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;
  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      emailVerifiedAt: true,
      walletBalance: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  });
  if (!customer) return jsonError("Customer not found", [], 404);
  return jsonSuccess(customer);
}

export async function PATCH(request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  try {
    const updated = await prisma.customer.update({
      where: { id: params.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
        ...(parsed.data.email !== undefined ? { email: parsed.data.email.toLowerCase().trim() } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone?.trim() || null } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(parsed.data.emailVerified !== undefined
          ? { emailVerifiedAt: parsed.data.emailVerified ? new Date() : null }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        emailVerifiedAt: true,
      },
    });
    await logActivity({
      adminId: gate.session.user.id,
      action: "customer_update",
      subject: updated.email,
      meta: { customerId: updated.id },
    });
    return jsonSuccess(updated);
  } catch (error) {
    if (error?.code === "P2002") return jsonError("That email or phone is already in use", [], 409);
    console.error("[admin/customers/:id PATCH]", error);
    return jsonError("Could not update customer", [], 500);
  }
}

export async function DELETE(_request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const customer = await prisma.customer.findUnique({
    where: { id: params.id },
    select: { id: true, email: true },
  });
  if (!customer) return jsonError("Customer not found", [], 404);

  try {
    await prisma.customer.delete({ where: { id: params.id } });
    await logActivity({
      adminId: gate.session.user.id,
      action: "customer_delete",
      subject: customer.email,
      meta: { customerId: customer.id },
    });
    return jsonSuccess({ deleted: true });
  } catch (error) {
    if (error?.code === "P2003" || error?.code === "P2014") {
      await prisma.customer.update({ where: { id: params.id }, data: { isActive: false } });
      return jsonSuccess({
        deactivated: true,
        message: "This customer has order history, so the account was deactivated instead of deleted.",
      });
    }
    console.error("[admin/customers/:id DELETE]", error);
    return jsonError("Could not delete customer", [], 500);
  }
}
