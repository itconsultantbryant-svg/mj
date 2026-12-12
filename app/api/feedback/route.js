import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { chatCompletion } from "@/lib/ai-router";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  subject: z.string().trim().max(160).optional().nullable(),
  message: z.string().trim().min(10).max(2000),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  source: z.string().trim().max(80).optional().nullable(),
});

const FALLBACK_ACK =
  "Thank you for sharing your feedback with Market Junction. We have received it and passed it to our admin team for review. We appreciate you helping us improve.";

/**
 * Public app-feedback intake. Saves the feedback for admin review and
 * replies with an AI-generated acknowledgment (template fallback when the
 * AI is unavailable). Never asks for PINs, passwords, or OTP codes.
 */
export async function POST(request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Please write a little more about your experience (at least 10 characters)", parsed.error.flatten().fieldErrors, 422);
  }

  const data = parsed.data;
  const created = await prisma.feedback.create({
    data: {
      name: data.name?.trim() || null,
      email: data.email?.trim().toLowerCase() || null,
      phone: data.phone?.trim() || null,
      subject: data.subject?.trim() || null,
      message: data.message.trim(),
      rating: data.rating ?? null,
      source: data.source?.trim() || "home-newsletter",
      status: "new",
    },
  });

  let acknowledgement = FALLBACK_ACK;
  const routed = await chatCompletion({
    messages: [
      {
        role: "system",
        content:
          "You are the Market Junction assistant. Write a short, warm acknowledgment (2-3 sentences) thanking the user for app feedback, confirming it has been received and passed to the admin team for review and action. Do not promise specific changes or timelines. Never ask for passwords, PINs, or verification codes.",
      },
      {
        role: "user",
        content: `Feedback from ${created.name || "a shopper"}: ${created.message}`,
      },
    ],
    temperature: 0.5,
    maxTokens: 180,
  }).catch(() => null);

  if (routed?.text) acknowledgement = routed.text;

  await prisma.feedback
    .update({ where: { id: created.id }, data: { aiReply: acknowledgement } })
    .catch(() => {});

  return jsonSuccess(
    {
      received: true,
      acknowledgement,
      aiModel: routed?.model || null,
    },
    {},
    201
  );
}
