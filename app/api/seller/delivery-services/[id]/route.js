import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(60).optional().nullable(),
  county: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().max(100).optional().nullable(),
  area: z.string().trim().max(160).optional().nullable(),
  fee: z.coerce.number().min(0).max(10000).optional(),
  expressFee: z.coerce.number().min(0).max(10000).optional().nullable(),
  etaDays: z.coerce.number().int().min(0).max(60).optional(),
  isActive: z.boolean().optional(),
});

async function ownedService(id, sellerId) {
  return prisma.storeDelivery.findFirst({ where: { id, sellerId }, select: { id: true } });
}

export async function PATCH(request, { params }) {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const owned = await ownedService(params.id, gate.session.user.id);
  if (!owned) return jsonError("Delivery service not found", [], 404);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const service = await prisma.storeDelivery.update({
    where: { id: params.id },
    data: parsed.data,
  });
  return jsonSuccess({ service });
}

export async function DELETE(_request, { params }) {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const owned = await ownedService(params.id, gate.session.user.id);
  if (!owned) return jsonError("Delivery service not found", [], 404);

  const used = await prisma.order.count({ where: { storeDeliveryId: params.id } });
  if (used > 0) {
    const service = await prisma.storeDelivery.update({
      where: { id: params.id },
      data: { isActive: false },
    });
    return jsonSuccess({ service, deactivated: true });
  }

  await prisma.storeDelivery.delete({ where: { id: params.id } });
  return jsonSuccess({ deleted: true });
}
