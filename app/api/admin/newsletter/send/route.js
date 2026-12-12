import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { recordAdminAudit } from "@/lib/audit";
import { sendRawEmail } from "@/lib/email";
import { SITE_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

const schema = z.object({
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(10000),
});

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function messageToHtml(message) {
  return String(message)
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replaceAll("\n", "<br>")}</p>`)
    .join("\n");
}

/** Send a newsletter email to all active subscribers (admin only). */
export async function POST(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Enter a subject and message (at least 10 characters)", parsed.error.flatten().fieldErrors, 422);
  }

  const { subject, message } = parsed.data;
  const subscribers = await prisma.newsletterSubscriber.findMany({
    where: { isActive: true },
    select: { email: true },
    take: 1000,
  });

  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#14141c;max-width:640px;margin:0 auto;padding:24px">
<h1 style="font-size:22px;margin:0 0 16px">${escapeHtml(SITE_NAME)}</h1>
${messageToHtml(message)}
<hr style="border:none;border-top:1px solid #e7e9f2;margin:24px 0">
<p style="font-size:12px;color:#6b7280">You are receiving this because you subscribed to ${escapeHtml(SITE_NAME)} updates. Reply to this email to unsubscribe.</p>
</body></html>`;

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const BATCH = 10;
  for (let i = 0; i < subscribers.length; i += BATCH) {
    const batch = subscribers.slice(i, i + BATCH);
    const results = await Promise.allSettled(
      batch.map((s) => sendRawEmail({ to: s.email, subject, html, text: message }))
    );
    for (const result of results) {
      if (result.status === "fulfilled" && result.value?.sent) sent += 1;
      else if (result.status === "fulfilled" && result.value?.skipped) skipped += 1;
      else failed += 1;
    }
  }

  await recordAdminAudit({
    session: gate.session,
    action: "newsletter.send",
    target: "newsletter",
    metadata: { subject, recipients: subscribers.length, sent, skipped, failed },
  }).catch(() => {});

  return jsonSuccess({
    recipients: subscribers.length,
    sent,
    skipped,
    failed,
    smtpConfigured: skipped === 0 || sent + failed > 0,
  });
}
