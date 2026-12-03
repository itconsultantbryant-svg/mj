import { jsonSuccess, jsonError } from "@/lib/api-response";
import { saveUploadedImage } from "@/lib/upload-storage";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { chatMediaUrl, cleanupOldChatMedia } from "@/lib/chat/media";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Chat image upload.
 *
 * Authenticates via visitor key (header or cookie) so both guests and
 * signed-in customers can attach product photos to a conversation. Files are
 * stored under public/uploads/chat/ and served through /api/media.
 *
 * Accepts multipart/form-data:
 *   - file: image (png/jpg/webp/gif/avif/heic, max 15 MB)
 *   - instructions: optional text the user typed alongside the photo
 */
export async function POST(request) {
  try {
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) {
      return jsonError("Missing visitor key", [], 400);
    }

    await resolveVisitor(visitorKey, null);

    let form;
    try {
      form = await request.formData();
    } catch {
      return jsonError("Invalid form-data", [], 400);
    }

    const file = form.get("file");
    if (!file || typeof file === "string") {
      return jsonError("No image file provided", [], 422);
    }

    const instructions = form.get("instructions");
    const instructionsText =
      typeof instructions === "string" ? instructions.trim() : "";

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveUploadedImage({
      buffer,
      mime: file.type,
      originalName: file.name || "",
      folder: "uploads/chat",
    });

    const relativePath = saved.relativePath; // e.g. /uploads/chat/1234567890-abcd.jpg
    const mediaUrl = chatMediaUrl(relativePath, visitorKey);
    void cleanupOldChatMedia();

    return jsonSuccess({
      path: relativePath,
      url: mediaUrl,
      size: saved.size,
      type: saved.type,
      instructions: instructionsText,
      visitorKey,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    if (message.includes("Unsupported")) return jsonError(message, [], 415);
    if (message.includes("too large")) return jsonError(message, [], 413);
    console.error("[chat/upload]", err);
    return jsonError("Upload failed", [], 500);
  }
}
