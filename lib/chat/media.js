import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import { getPublicRoot } from "@/lib/upload-storage";

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RETENTION_HOURS = 72;

/**
 * Chat uploads are private to the visitor who created them. URLs are signed
 * with an expiry so a copied link cannot be used by another visitor or after
 * the retention window.
 */
function getSecret() {
  return (
    process.env.CHAT_MEDIA_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "market-junction-dev-chat-media-secret"
  );
}

/**
 * @param {string} relativePath
 */
export function resolveChatMediaPath(relativePath) {
  const cleaned = String(relativePath || "")
    .trim()
    .replace(/^\/+/, "")
    .replace(/\\/g, "/");

  if (!cleaned.startsWith("uploads/chat/")) return null;
  const segments = cleaned.split("/").filter(Boolean);
  if (segments.some((segment) => segment === "." || segment === ".." || segment.includes("%"))) {
    return null;
  }
  return segments.join("/");
}

/**
 * @param {string} relativePath
 * @param {string} visitorKey
 * @param {number} [ttlMs]
 */
export function signChatMedia(relativePath, visitorKey, ttlMs = DEFAULT_TTL_MS) {
  const cleanPath = resolveChatMediaPath(relativePath);
  if (!cleanPath) throw new Error("Invalid chat media path");
  const expires = Date.now() + ttlMs;
  const payload = `${cleanPath}|${visitorKey}|${expires}`;
  const signature = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${expires}.${signature}`;
}

/**
 * @param {string} relativePath
 * @param {string} token
 * @param {string} visitorKey
 */
export function verifyChatMedia(relativePath, token, visitorKey) {
  const cleanPath = resolveChatMediaPath(relativePath);
  if (!cleanPath || !token || !visitorKey) return false;

  const [rawExpires, providedSignature] = String(token).split(".");
  const expires = Number(rawExpires);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;

  const payload = `${cleanPath}|${visitorKey}|${expires}`;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");

  const a = Buffer.from(expected);
  const b = Buffer.from(providedSignature || "");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Build a browser URL for a private chat upload.
 * @param {string} relativePath
 * @param {string} visitorKey
 */
export function chatMediaUrl(relativePath, visitorKey) {
  const cleanPath = resolveChatMediaPath(relativePath);
  if (!cleanPath) return "";
  const token = signChatMedia(cleanPath, visitorKey);
  const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");
  return `/api/chat/media/${encodedPath}?token=${encodeURIComponent(token)}`;
}

/**
 * Best-effort cleanup of old chat uploads. Never throws into the request path.
 */
export async function cleanupOldChatMedia() {
  const retentionMs =
    Number(process.env.CHAT_MEDIA_RETENTION_HOURS || DEFAULT_RETENTION_HOURS) * 60 * 60 * 1000;
  const cutoff = Date.now() - retentionMs;
  const root = path.join(getPublicRoot(), "uploads", "chat");

  async function walk(directory) {
    let entries;
    try {
      entries = await fs.readdir(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(directory, entry.name);
      try {
        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile()) {
          const stat = await fs.stat(full);
          if (stat.mtimeMs < cutoff) await fs.unlink(full);
        }
      } catch {
        /* ignore individual cleanup failures */
      }
    }
  }

  await walk(root);
}
