import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["new", "reviewed", "resolved"]),
});

/** Update a feedback item's review status (admin only). */
export async function PATCH(request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid status", [], 422);

  const updated = await prisma.feedback.update({
    where: { id: params.id },
    data: { status: parsed.data.status },
  });
  return jsonSuccess({ feedback: updated });
}

export async function DELETE(_request, { params }) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  await prisma.feedback.delete({ where: { id: params.id } });
  return jsonSuccess({ deleted: true });
}
