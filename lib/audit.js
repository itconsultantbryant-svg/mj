import { prisma } from "@/lib/prisma";

/**
 * Record an admin action. Never include secrets such as API keys, PINs, or
 * one-time codes in metadata.
 * @param {{ session?: any; action: string; target: string; metadata?: unknown }} input
 */
export async function recordAdminAudit({ session, action, target, metadata }) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId: session?.user?.id || null,
        actorEmail: session?.user?.email || null,
        action,
        target,
        metadata: metadata == null ? null : JSON.stringify(metadata),
      },
    });
  } catch (error) {
    console.error("[audit] could not record action", error instanceof Error ? error.message : "unknown");
  }
}
