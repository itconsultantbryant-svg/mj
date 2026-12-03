import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireSessionRoles } from "@/lib/api-auth";
import { recordAdminAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const STATUSES = new Set([
  "pending",
  "pending_reconciliation",
  "settled",
  "reconciled",
  "disputed",
  "failed",
  "written_off",
]);

const patchSchema = z.object({
  recordId: z.string().min(1),
  status: z.enum([
    "pending",
    "pending_reconciliation",
    "settled",
    "reconciled",
    "disputed",
    "failed",
    "written_off",
  ]),
  note: z.string().trim().max(500).optional().default(""),
});

/** Financial records and refunds for admin reconciliation (no secrets). */
export async function GET() {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const [records, refunds] = await Promise.all([
    prisma.financialRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { order: { select: { code: true, customerId: true } } },
    }),
    prisma.refund.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { order: { select: { code: true } } },
    }),
  ]);

  return jsonSuccess({ records, refunds });
}

/** Update reconciliation bookkeeping only. Never triggers a payment/refund. */
export async function PATCH(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError("Invalid update", parsed.error.flatten().fieldErrors, 422);
  }
  if (!STATUSES.has(parsed.data.status)) {
    return jsonError("Unsupported status", [], 422);
  }

  const existing = await prisma.financialRecord.findUnique({
    where: { id: parsed.data.recordId },
    select: { id: true, status: true, type: true },
  });
  if (!existing) return jsonError("Financial record not found", [], 404);

  const updated = await prisma.financialRecord.update({
    where: { id: parsed.data.recordId },
    data: {
      status: parsed.data.status,
      ...(parsed.data.note ? { note: parsed.data.note } : {}),
    },
  });

  await recordAdminAudit({
    session: gate.session,
    action: "finance.record.update",
    target: parsed.data.recordId,
    metadata: {
      type: existing.type,
      from: existing.status,
      to: parsed.data.status,
      note: parsed.data.note || null,
    },
  });

  return jsonSuccess(updated);
}
