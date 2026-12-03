import { jsonError, jsonSuccess } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { cleanupOldChatMedia } from "@/lib/chat/media";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_TRANSCRIPT_DAYS = 30;
const DEFAULT_ANALYTICS_DAYS = 90;

/**
 * Privacy retention job. Deletes expired private chat uploads, transcripts,
 * stale checkout intents, and old assistant analytics metadata.
 *
 * Call with Authorization: Bearer CRON_SECRET or ?secret=CRON_SECRET.
 */
export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return jsonError("Cron not configured", [], 503);

  const auth = request.headers.get("authorization");
  const querySecret = request.nextUrl.searchParams.get("secret");
  if (auth !== `Bearer ${secret}` && querySecret !== secret) {
    return jsonError("Unauthorized", [], 401);
  }

  const transcriptDays = Number(process.env.CHAT_TRANSCRIPT_RETENTION_DAYS || DEFAULT_TRANSCRIPT_DAYS);
  const analyticsDays = Number(process.env.CHAT_ANALYTICS_RETENTION_DAYS || DEFAULT_ANALYTICS_DAYS);
  const transcriptCutoff = new Date(Date.now() - transcriptDays * 24 * 60 * 60 * 1000);
  const analyticsCutoff = new Date(Date.now() - analyticsDays * 24 * 60 * 60 * 1000);

  const [media, transcripts, intents, analytics] = await Promise.all([
    cleanupOldChatMedia().then(() => ({ deleted: "expired" })).catch(() => ({ deleted: 0 })),
    prisma.chatMessage.deleteMany({ where: { createdAt: { lt: transcriptCutoff } } }),
    prisma.chatCheckoutIntent.deleteMany({
      where: { expiresAt: { lt: new Date() }, status: { not: "completed" } },
    }),
    prisma.userInteraction.deleteMany({
      where: { createdAt: { lt: analyticsCutoff }, eventType: { startsWith: "assistant_" } },
    }),
  ]);

  // Sessions can only be removed after their messages are gone, so this step
  // must follow the transcript cleanup rather than run alongside it.
  const emptySessions = await prisma.chatSession
    .findMany({
      where: { updatedAt: { lt: transcriptCutoff }, messages: { none: {} } },
      select: { id: true },
      take: 1000,
    })
    .then((sessions) =>
      sessions.length
        ? prisma.chatSession.deleteMany({ where: { id: { in: sessions.map((s) => s.id) } } })
        : { count: 0 }
    );

  return jsonSuccess({
    media,
    transcriptsDeleted: transcripts.count,
    emptySessionsDeleted: emptySessions.count,
    expiredIntentsDeleted: intents.count,
    assistantAnalyticsDeleted: analytics.count,
    policy: {
      mediaRetentionHours: Number(process.env.CHAT_MEDIA_RETENTION_HOURS || 72),
      transcriptRetentionDays: transcriptDays,
      analyticsRetentionDays: analyticsDays,
      locationRetentionDays: 30,
    },
  });
}
