import path from "node:path";
import fs from "node:fs/promises";
import { getPublicRoot, mimeFromExtension } from "@/lib/upload-storage";
import { resolveChatMediaPath, verifyChatMedia } from "@/lib/chat/media";
import { VISITOR_COOKIE } from "@/lib/chat/visitor";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Private chat media. A signed, expiring URL AND the owning visitor key are
 * required, so uploaded photos/voice notes cannot be browsed by other
 * customers or used as public order evidence.
 */
export async function GET(request, { params }) {
  const segments = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);
  const relativePath = resolveChatMediaPath(segments.join("/"));
  if (!relativePath) return new Response("Not found", { status: 404 });

  const visitorKey =
    request.headers.get("x-visitor-key") || request.cookies.get(VISITOR_COOKIE)?.value;
  const token = new URL(request.url).searchParams.get("token");
  if (!visitorKey || !verifyChatMedia(relativePath, token, visitorKey)) {
    return new Response("Forbidden", { status: 403 });
  }

  const absolute = path.join(getPublicRoot(), ...relativePath.split("/"));
  let buffer;
  try {
    buffer = await fs.readFile(absolute);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const contentType = mimeFromExtension(path.extname(relativePath));
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });

  const range = request.headers.get("range");
  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (!match) return new Response("Invalid range", { status: 416 });
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : buffer.length - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= buffer.length) {
      return new Response("Invalid range", { status: 416 });
    }
    const safeEnd = Math.min(end, buffer.length - 1);
    headers.set("Content-Range", `bytes ${start}-${safeEnd}/${buffer.length}`);
    headers.set("Content-Length", String(safeEnd - start + 1));
    return new Response(buffer.subarray(start, safeEnd + 1), { status: 206, headers });
  }

  headers.set("Content-Length", String(buffer.length));
  return new Response(buffer, { status: 200, headers });
}
