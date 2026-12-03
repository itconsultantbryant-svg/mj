import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireSessionRoles } from "@/lib/api-auth";
import { getUsdLrdRate } from "@/lib/exchange-rate";
import { recordAdminAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const overrideSchema = z.object({
  rate: z.coerce.number().positive().max(1000),
  note: z.string().trim().max(300).optional().default(""),
});

export async function GET() {
  const auth = await requireSessionRoles(["admin"]);
  if (!auth.ok) return auth.response;

  const history = await prisma.exchangeRate.findMany({
    where: { baseCurrency: "USD", quoteCurrency: "LRD" },
    orderBy: [{ fetchedAt: "desc" }],
    take: 30,
  });

  let current = null;
  let rateError = null;
  try {
    current = await getUsdLrdRate();
  } catch (error) {
    rateError = error instanceof Error ? error.message : "Rate unavailable";
  }

  return jsonSuccess({
    current,
    history,
    sourceConfigured: Boolean(process.env.EXCHANGE_RATE_API_URL),
    rateError,
  });
}

export async function POST(request) {
  const auth = await requireSessionRoles(["admin"]);
  if (!auth.ok) return auth.response;

  const parsed = overrideSchema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError("Invalid rate", parsed.error.flatten().fieldErrors, 422);
  }

  const effectiveDate = new Date().toISOString().slice(0, 10);
  const saved = await prisma.exchangeRate.upsert({
    where: {
      baseCurrency_quoteCurrency_effectiveDate: {
        baseCurrency: "USD",
        quoteCurrency: "LRD",
        effectiveDate,
      },
    },
    create: {
      baseCurrency: "USD",
      quoteCurrency: "LRD",
      rate: parsed.data.rate,
      source: "admin_override",
      note: parsed.data.note || "Manual admin override",
      isOverride: true,
      effectiveDate,
    },
    update: {
      rate: parsed.data.rate,
      source: "admin_override",
      note: parsed.data.note || "Manual admin override",
      isOverride: true,
      fetchedAt: new Date(),
    },
  });

  await recordAdminAudit({
    session: auth.session,
    action: "exchange_rate.override",
    target: "USD/LRD",
    metadata: { rate: saved.rate, effectiveDate },
  });

  return jsonSuccess(saved);
}
