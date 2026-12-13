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
    const data = { lastSeenAt: new Date() };
    if (customerId && !existing.customerId) {
      // customerId is unique: another visitor row may already own this
      // customer (second device / cleared cookie). Only link when free.
      const owner = await prisma.visitorProfile
        .findUnique({ where: { customerId } })
        .catch(() => null);
      if (!owner || owner.visitorKey === visitorKey) data.customerId = customerId;
    }
    try {
      return await prisma.visitorProfile.update({ where: { visitorKey }, data });
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      return prisma.visitorProfile.update({
        where: { visitorKey },
        data: { lastSeenAt: new Date() },
      });
    }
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
    const byKey = await prisma.visitorProfile.findUnique({ where: { visitorKey } });
    if (byKey) {
      return prisma.visitorProfile
        .update({ where: { visitorKey }, data: { lastSeenAt: new Date() } })
        .catch(() => byKey);
    }
    if (customerId) {
      const owner = await prisma.visitorProfile.findUnique({ where: { customerId } });
      if (owner) {
        return prisma.visitorProfile.update({
          where: { visitorKey: owner.visitorKey },
          data: { lastSeenAt: new Date() },
        });
      }
    }
    throw error;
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
