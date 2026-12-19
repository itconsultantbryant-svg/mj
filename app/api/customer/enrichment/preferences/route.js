import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { normalizeSocialHandle } from "@/lib/enrichment";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  optIn: z.boolean().optional(),
  socialHandle: z.string().trim().max(120).nullable().optional(),
});

/** Customer's current enrichment consent + declared handles. */
export async function GET() {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const customer = await prisma.customer.findUnique({
    where: { id: gate.session.user.id },
    select: {
      enrichmentOptIn: true,
      enrichmentOptInAt: true,
      socialHandle: true,
      enrichmentProfile: true,
      enrichmentUpdatedAt: true,
    },
  });
  if (!customer) return jsonError("Account not found", [], 404);

  return jsonSuccess({
    optIn: customer.enrichmentOptIn,
    optInAt: customer.enrichmentOptInAt,
    socialHandle: customer.socialHandle,
    profile: customer.enrichmentProfile,
    updatedAt: customer.enrichmentUpdatedAt,
  });
}

export async function PATCH(request) {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid preferences", parsed.error.flatten().fieldErrors, 422);

  const data = {};
  if (parsed.data.socialHandle !== undefined) {
    const handle = parsed.data.socialHandle ? normalizeSocialHandle(parsed.data.socialHandle) : null;
    data.socialHandle = handle;
  }
  if (parsed.data.optIn !== undefined) {
    data.enrichmentOptIn = parsed.data.optIn;
    data.enrichmentOptInAt = parsed.data.optIn ? new Date() : null;
    if (!parsed.data.optIn) {
      // Opting out immediately deletes derived enrichment data.
      data.enrichmentProfile = null;
      data.enrichmentUpdatedAt = null;
    }
  }

  const updated = await prisma.customer.update({
    where: { id: gate.session.user.id },
    data,
    select: {
      enrichmentOptIn: true,
      enrichmentOptInAt: true,
      socialHandle: true,
      enrichmentProfile: true,
      enrichmentUpdatedAt: true,
    },
  });

  return jsonSuccess({
    optIn: updated.enrichmentOptIn,
    optInAt: updated.enrichmentOptInAt,
    socialHandle: updated.socialHandle,
    profile: updated.enrichmentProfile,
    updatedAt: updated.enrichmentUpdatedAt,
  });
}

/** Erase all stored enrichment data (keeps the opt-in choice itself). */
export async function DELETE() {
  const gate = await requireSessionRoles(["customer"]);
  if (!gate.ok) return gate.response;

  await prisma.customer.update({
    where: { id: gate.session.user.id },
    data: { enrichmentProfile: null, enrichmentUpdatedAt: null },
  });
  return jsonSuccess({ erased: true });
}
