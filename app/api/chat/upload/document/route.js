import { z } from "zod";
import { auth } from "@/lib/auth";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { chatMediaUrl, cleanupOldChatMedia } from "@/lib/chat/media";
import { saveUploadedDocument } from "@/lib/upload-storage";
import {
  containsSensitiveCredential,
  CREDENTIAL_SAFETY_MESSAGE,
} from "@/lib/chat/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const purposeSchema = z.enum([
  "general",
  "receipt",
  "invoice",
  "order_screenshot",
  "refund_evidence",
]);
const RESTRICTED_PURPOSES = new Set(["receipt", "invoice", "order_screenshot", "refund_evidence"]);

/**
 * Private document / order-proof upload for the assistant.
 *
 * Order-related attachments are only accepted for an order the signed-in
 * customer owns or one created by this visitor in chat. Attachments never
 * authorize a payment, refund, or account change and are stored behind signed,
 * expiring visitor-scoped URLs.
 */
export async function POST(request) {
  try {
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) return jsonError("Missing visitor key", [], 400);

    const session = await auth();
    const customerId = session?.user?.role === "customer" ? session.user.id : null;
    await resolveVisitor(visitorKey, customerId);

    let form;
    try {
      form = await request.formData();
    } catch {
      return jsonError("Invalid form-data", [], 400);
    }

    const file = form.get("file");
    if (!file || typeof file === "string") {
      return jsonError("No document provided", [], 422);
    }

    const parsedPurpose = purposeSchema.safeParse(form.get("purpose") || "general");
    if (!parsedPurpose.success) {
      return jsonError("Invalid document purpose", [], 422);
    }
    const purpose = parsedPurpose.data;

    const instructions = typeof form.get("instructions") === "string"
      ? String(form.get("instructions")).trim().slice(0, 2000)
      : "";
    const orderCodeRaw = typeof form.get("orderCode") === "string"
      ? String(form.get("orderCode")).trim().toUpperCase()
      : "";
    const orderCode =
      orderCodeRaw || instructions.match(/\bORD-[A-Z0-9-]+\b/i)?.[0]?.toUpperCase() || null;

    if (
      containsSensitiveCredential(instructions) ||
      containsSensitiveCredential(file.name || "")
    ) {
      return jsonError(CREDENTIAL_SAFETY_MESSAGE, [], 422);
    }

    if (RESTRICTED_PURPOSES.has(purpose)) {
      if (!orderCode) {
        return jsonError("Add the order code before attaching order proof", [], 422);
      }
      const order = await prisma.order.findUnique({
        where: { code: orderCode },
        select: { id: true, customerId: true },
      });
      const chatIntent = await prisma.chatCheckoutIntent.findFirst({
        where: { visitorKey, orderCode },
        select: { id: true },
      });
      const ownedByCustomer = Boolean(customerId && order?.customerId === customerId);
      if (!order || (!ownedByCustomer && !chatIntent)) {
        return jsonError("You can only attach proof for your own orders", [], 403);
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveUploadedDocument({
      buffer,
      mime: file.type,
      originalName: file.name || "",
    });

    // Searchable text formats can be screened before storage. Screenshots are
    // never OCR'd or echoed; the UI warns customers not to photograph PINs.
    if (["application/pdf", "text/plain", "text/csv"].includes(saved.type)) {
      const sample = buffer.toString("utf8", 0, Math.min(buffer.length, 500_000));
      if (containsSensitiveCredential(sample)) {
        return jsonError(CREDENTIAL_SAFETY_MESSAGE, [], 422);
      }
    }

    const url = chatMediaUrl(saved.relativePath, visitorKey);
    void cleanupOldChatMedia();
    void prisma.userInteraction
      .create({
        data: {
          visitorKey,
          customerId,
          eventType: "assistant_document_upload",
          path: "/assistant",
          metadata: JSON.stringify({
            purpose,
            type: saved.type,
            size: saved.size,
            hasOrderCode: Boolean(orderCode),
          }),
        },
      })
      .catch(() => {});

    return jsonSuccess({
      path: saved.relativePath,
      url,
      size: saved.size,
      type: saved.type,
      purpose,
      orderCode: RESTRICTED_PURPOSES.has(purpose) ? orderCode : null,
      note: RESTRICTED_PURPOSES.has(purpose)
        ? "Private attachment saved for support review. It cannot change an order, payment, or refund."
        : "Private document saved. I can't use an attachment to authorize a payment, refund, or account change.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document upload failed";
    if (message.includes("Unsupported")) return jsonError(message, [], 415);
    if (message.includes("too large")) return jsonError(message, [], 413);
    console.error("[chat/upload/document]", message);
    return jsonError("Document upload failed", [], 500);
  }
}
