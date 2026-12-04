import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  county: z.string().min(2).max(100),
  city: z.string().max(100).optional().nullable(),
  area: z.string().max(160).optional().nullable(),
  fee: z.coerce.number().min(0).max(10000),
  expressFee: z.coerce.number().min(0).max(10000).optional().nullable(),
  etaDays: z.coerce.number().int().min(0).max(60).default(1),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;
  const coverage = await prisma.deliveryCoverage.findMany({
    where: { companyId: gate.session.user.id },
    orderBy: [{ county: "asc" }, { city: "asc" }],
  });
  return jsonSuccess({ coverage });
}

export async function POST(request) {
  const gate = await requireSessionRoles(["delivery"]);
  if (!gate.ok) return gate.response;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const row = await prisma.deliveryCoverage.create({
    data: {
      companyId: gate.session.user.id,
      county: parsed.data.county.trim(),
      city: parsed.data.city?.trim() || null,
      area: parsed.data.area?.trim() || null,
      fee: parsed.data.fee,
      expressFee: parsed.data.expressFee ?? null,
      etaDays: parsed.data.etaDays,
      isActive: parsed.data.isActive,
    },
  });
  return jsonSuccess(row, {}, 201);
}
