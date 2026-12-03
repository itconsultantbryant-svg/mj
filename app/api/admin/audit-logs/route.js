import { jsonSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireSessionRoles(["admin"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 50), 1), 200);
  const logs = await prisma.adminAuditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return jsonSuccess(logs);
}
