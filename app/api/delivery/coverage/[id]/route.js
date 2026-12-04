import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  county: z.string().min(2).max(100).optional(),
  city: z.string().max(100).optional().nullable(),
  area: z.string().max(160).optional().nullable(),
  fee: z.coerce.number().min(0).max(10000).optional(),
  expressFee: z.coerce.number().min(0).max(10000).optional().nullable(),
  etaDays: z.coerce.number().int().min(0).max(60).optional(),
  isActive: z.boolean().optional(),
});

async function owned(gate, id) {
  return prisma.deliveryCoverage.findFirst({
    where: { id, companyId: gate.session.user.id },
    select: { id: true },
  });
}

export async function PATCH(request, { params }) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;
  if (!(await owned(gate, params.id))) return jsonError("Coverage area not found", [], 404);

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const updated = await prisma.deliveryCoverage.update({
    where: { id: params.id },
    data: {
      ...(parsed.data.county !== undefined ? { county: parsed.data.county.trim() } : {}),
      ...(parsed.data.city !== undefined ? { city: parsed.data.city?.trim() || null } : {}),
      ...(parsed.data.area !== undefined ? { area: parsed.data.area?.trim() || null } : {}),
      ...(parsed.data.fee !== undefined ? { fee: parsed.data.fee } : {}),
      ...(parsed.data.expressFee !== undefined ? { expressFee: parsed.data.expressFee ?? null } : {}),
      ...(parsed.data.etaDays !== undefined ? { etaDays: parsed.data.etaDays } : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    },
  });
  return jsonSuccess(updated);
}

export async function DELETE(_request, { params }) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;
  if (!(await owned(gate, params.id))) return jsonError("Coverage area not found", [], 404);
  await prisma.deliveryCoverage.delete({ where: { id: params.id } });
  return jsonSuccess({ deleted: true });
}
