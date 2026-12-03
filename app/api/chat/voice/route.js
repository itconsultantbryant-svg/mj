import { jsonSuccess, jsonError } from "@/lib/api-response";
import { saveUploadedAudio } from "@/lib/upload-storage";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { chatMediaUrl, cleanupOldChatMedia } from "@/lib/chat/media";
import { containsSensitiveCredential, CREDENTIAL_SAFETY_MESSAGE } from "@/lib/chat/security";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Chat voice messages.
 *
 * Transcribes recorded audio with OpenAI Whisper when OPENAI_API_KEY is set,
 * extracts risky amounts/quantities for confirmation, and stores the audio as
 * a private, expiring chat asset. When transcription is unavailable the
 * customer can still type or edit a transcript and continue normally.
 *
 * Payment PINs and one-time codes are rejected before anything is persisted.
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

    const audio = form.get("audio");
    if (!audio || typeof audio === "string") {
      return jsonError("No audio file provided", [], 422);
    }

    const languageHint = form.get("language");
    const requestedLanguage =
      typeof languageHint === "string" && languageHint.trim() ? languageHint.trim() : "en";
    const language = /^[a-z]{2,3}$/i.test(requestedLanguage.split("-")[0])
      ? requestedLanguage.split("-")[0].toLowerCase()
      : "en";

    const buffer = Buffer.from(await audio.arrayBuffer());
    const originalName = audio.name || "voice-message.webm";
    const declaredMime = audio.type || "audio/webm";

    const apiKey = process.env.OPENAI_API_KEY;
    let transcript = "";
    let confidence = "unknown";

    if (apiKey) {
      try {
        const whisperForm = new FormData();
        whisperForm.append(
          "file",
          new Blob([buffer], { type: declaredMime }),
          originalName
        );
        whisperForm.append("model", process.env.OPENAI_TRANSCRIPTION_MODEL || "whisper-1");
        whisperForm.append("language", language);
        whisperForm.append(
          "prompt",
          "Market Junction is a Liberian marketplace. Expect Liberian English, local place names such as Monrovia, Paynesville, Buchanan, and Gbarnga, and prices in USD or LRD. Never include payment PINs, OTPs, or verification codes."
        );

        const whisperRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          body: whisperForm,
        });

        if (whisperRes.ok) {
          const whisperData = await whisperRes.json();
          transcript = String(whisperData.text || "").trim();
          confidence = transcript ? "high" : "low";
        } else {
          const status = whisperRes.status;
          console.error("[whisper] transcription failed with status", status);
        }
      } catch (error) {
        console.error("[whisper] transcription unavailable", error instanceof Error ? error.message : "unknown error");
      }
    }

    // Never persist a transcript that asks for a secret the provider must own.
    if (containsSensitiveCredential(transcript)) {
      return jsonError(CREDENTIAL_SAFETY_MESSAGE, [], 422);
    }

    const detected = { amounts: [], quantities: [] };
    const amountRegex = /(?:US\s*\$|USD|L\s*\$|LRD)\s*(\d+(?:\.\d+)?)/gi;
    let amountMatch;
    while ((amountMatch = amountRegex.exec(transcript)) !== null) {
      const raw = amountMatch[0];
      detected.amounts.push({
        value: Number(amountMatch[1]),
        currency: /\bLRD\b/i.test(raw) || raw.trim().toLowerCase().startsWith("l$") ? "LRD" : "USD",
        raw,
      });
    }

    const qtyRegex = /(?:x|qty|quantity|of)\s*(\d{1,3})\b/gi;
    let qtyMatch;
    while ((qtyMatch = qtyRegex.exec(transcript)) !== null) {
      detected.quantities.push(Number(qtyMatch[1]));
    }

    // Save only after transcription/safety checks so rejected audio leaves no
    // persistent copy.
    const saved = await saveUploadedAudio({
      buffer,
      mime: declaredMime,
      originalName,
      folder: "uploads/chat/voice",
    });
    void cleanupOldChatMedia();

    const uncertain =
      detected.amounts.length > 0 ||
      detected.quantities.length > 0 ||
      confidence === "low" ||
      (apiKey && transcript.length < 3);

    return jsonSuccess({
      audioUrl: chatMediaUrl(saved.relativePath, visitorKey),
      audioPath: saved.relativePath,
      transcript,
      confidence,
      uncertain,
      detected,
      language,
      note: apiKey
        ? "Review and edit the transcript before sending. Never include payment PINs or one-time codes."
        : "Speech-to-text is not configured. Type or edit the transcript before sending.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Voice upload failed";
    if (message.includes("Unsupported audio")) return jsonError(message, [], 415);
    if (message.includes("too large")) return jsonError(message, [], 413);
    console.error("[chat/voice]", err);
    return jsonError("Voice processing failed", [], 500);
  }
}
