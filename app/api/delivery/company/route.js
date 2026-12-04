import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  phone: z.string().max(60).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  county: z.string().max(100).optional().nullable(),
  standardFee: z.coerce.number().min(0).max(10000).optional(),
  expressFee: z.coerce.number().min(0).max(10000).optional(),
});

export async function GET() {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;
  const company = await prisma.deliveryCompany.findUnique({
    where: { id: gate.session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      description: true,
      address: true,
      city: true,
      county: true,
      standardFee: true,
      expressFee: true,
      verificationStatus: true,
    },
  });
  if (!company) return jsonError("Delivery company not found", [], 404);
  return jsonSuccess(company);
}

export async function PATCH(request) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const updated = await prisma.deliveryCompany.update({
    where: { id: gate.session.user.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone?.trim() || null } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description?.trim() || null } : {}),
      ...(parsed.data.address !== undefined ? { address: parsed.data.address?.trim() || null } : {}),
      ...(parsed.data.city !== undefined ? { city: parsed.data.city?.trim() || null } : {}),
      ...(parsed.data.county !== undefined ? { county: parsed.data.county?.trim() || null } : {}),
      ...(parsed.data.standardFee !== undefined ? { standardFee: parsed.data.standardFee } : {}),
      ...(parsed.data.expressFee !== undefined ? { expressFee: parsed.data.expressFee } : {}),
    },
    select: {
      id: true,
      name: true,
      phone: true,
      standardFee: true,
      expressFee: true,
      city: true,
      county: true,
    },
  });
  return jsonSuccess(updated);
}
