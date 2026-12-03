import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const VISITOR_COOKIE = "shoplib_vid";

/**
 * @param {string} visitorKey
 * @param {string | null | undefined} customerId
 */
export async function ensureVisitorProfile(visitorKey, customerId) {
  const existing = await prisma.visitorProfile.findUnique({
    where: { visitorKey },
  });
  if (existing) {
    return prisma.visitorProfile.update({
      where: { visitorKey },
      data: {
        lastSeenAt: new Date(),
        ...(customerId && !existing.customerId ? { customerId } : {}),
      },
    });
  }
  try {
    return await prisma.visitorProfile.create({
      data: {
        visitorKey,
        customerId: customerId ?? null,
      },
    });
  } catch (error) {
    // The assistant issues several parallel requests on first load
    // (welcome, greeting config, zones). Two of them can both pass the
    // findUnique check before either creates the row; treat the losing
    // insert as an existing visitor instead of returning a 500.
    if (error?.code !== "P2002") throw error;
    return prisma.visitorProfile.update({
      where: { visitorKey },
      data: {
        lastSeenAt: new Date(),
        ...(customerId ? { customerId } : {}),
      },
    });
  }
}

/**
 * @param {string | undefined} visitorKeyHeader
 * @param {string | null | undefined} customerId
 */
export async function resolveVisitor(visitorKeyHeader, customerId) {
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get(VISITOR_COOKIE)?.value;
  const visitorKey = visitorKeyHeader || fromCookie;
  if (!visitorKey) return null;
  return ensureVisitorProfile(visitorKey, customerId);
}
