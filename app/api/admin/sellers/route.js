import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  q: z.string().optional(),
  // The manager sends status= (empty) for the "All" tab; treat as unset.
  status: z.preprocess(
    (v) => (v === "" || v === undefined ? undefined : v),
    z.enum(["pending", "approved", "rejected"]).optional()
  ),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const url = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return jsonError("Invalid query", parsed.error.flatten().fieldErrors, 422);
  const { q, status, page, perPage } = parsed.data;

  const where = {
    ...(status ? { verificationStatus: status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
            { shopName: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [sellers, total] = await Promise.all([
    prisma.seller.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        shopName: true,
        shopSlug: true,
        isActive: true,
        isShopActive: true,
        verificationStatus: true,
        onboardingSubmittedAt: true,
        accountVerifiedAt: true,
        totalEarnings: true,
        totalOrders: true,
        createdAt: true,
        _count: { select: { products: true } },
      },
    }),
    prisma.seller.count({ where }),
  ]);

  return jsonSuccess({ sellers, total, page, perPage });
}
