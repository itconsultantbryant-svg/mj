import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(60).optional().nullable(),
  county: z.string().trim().min(2).max(100),
  city: z.string().trim().max(100).optional().nullable(),
  area: z.string().trim().max(160).optional().nullable(),
  fee: z.coerce.number().min(0).max(10000),
  expressFee: z.coerce.number().min(0).max(10000).optional().nullable(),
  etaDays: z.coerce.number().int().min(0).max(60).default(1),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const services = await prisma.storeDelivery.findMany({
    where: { sellerId: gate.session.user.id },
    orderBy: [{ county: "asc" }, { city: "asc" }, { name: "asc" }],
  });
  return jsonSuccess({ services });
}

export async function POST(request) {
  const gate = await requireSessionRoles(["seller"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const service = await prisma.storeDelivery.create({
    data: { ...parsed.data, sellerId: gate.session.user.id },
  });
  return jsonSuccess({ service }, 201);
}
