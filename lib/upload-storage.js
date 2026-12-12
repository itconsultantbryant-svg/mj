import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isBareUploadFilename } from "@/lib/upload-url";

const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
]);

/** 15 MB — large product photos; direct Render upload avoids Vercel body limits. */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

/** Voice notes are small; keep a tighter cap for chat audio. */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/** Receipts and order evidence are kept smaller than product photos. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const ALLOWED_DOCUMENT_MIME = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
]);

const ALLOWED_AUDIO_MIME = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
]);

/**
 * @param {string} raw
 */
export function sanitizeUploadFolder(raw) {
  const parts = String(raw || "uploads")
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.replace(/[^a-z0-9_-]/gi, "").toLowerCase())
    .filter(Boolean);
  if (!parts.length || parts[0] !== "uploads") {
    return ["uploads", ...parts.filter((p) => p !== "uploads")].join("/");
  }
  return parts.join("/");
}

/**
 * Root directory for browser-served files (public/).
 */
export function getPublicRoot() {
  const configured = process.env.UPLOAD_PUBLIC_ROOT?.trim();
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), "public");
}

/**
 * @param {Buffer} buffer
 * @param {string} [declaredMime]
 * @param {string} [originalName]
 */
export function detectImageMime(buffer, declaredMime = "", originalName = "") {
  const declared = String(declaredMime || "").toLowerCase();
  if (ALLOWED_MIME.has(declared)) return declared === "image/jpg" ? "image/jpeg" : declared;

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (buffer.length >= 6 && buffer.toString("ascii", 0, 6) === "GIF87a") return "image/gif";
  if (buffer.length >= 6 && buffer.toString("ascii", 0, 6) === "GIF89a") return "image/gif";
  if (buffer.length >= 12 && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";

  const ext = path.extname(originalName || "").toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".avif") return "image/avif";
  if (ext === ".heic" || ext === ".heif") return "image/heic";

  return null;
}

function extFromMime(mime, fallback) {
  switch (mime) {
    case "image/png":
      return ".png";
    case "image/jpeg":
      return ".jpg";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    case "image/avif":
      return ".avif";
    case "image/heic":
    case "image/heif":
      return ".heic";
    case "audio/webm":
      return ".webm";
    case "audio/ogg":
      return ".ogg";
    case "audio/wav":
    case "audio/x-wav":
      return ".wav";
    case "audio/mpeg":
    case "audio/mp3":
      return ".mp3";
    case "audio/mp4":
    case "audio/x-m4a":
      return ".m4a";
    case "application/pdf":
      return ".pdf";
    case "text/plain":
      return ".txt";
    case "text/csv":
      return ".csv";
    default:
      return fallback || ".bin";
  }
}

/**
 * Validate and normalize an uploaded audio recording.
 * @param {Buffer} buffer
 * @param {string} [declaredMime]
 * @param {string} [originalName]
 */
export function detectAudioMime(buffer, declaredMime = "", originalName = "") {
  const declared = String(declaredMime || "").toLowerCase();
  if (ALLOWED_AUDIO_MIME.has(declared)) {
    if (declared === "audio/x-wav") return "audio/wav";
    if (declared === "audio/mp3") return "audio/mpeg";
    if (declared === "audio/x-m4a") return "audio/mp4";
    return declared;
  }

  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE") {
    return "audio/wav";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) {
    return "audio/mpeg";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") {
    return "audio/mp4";
  }
  if (buffer.length >= 4 && buffer.toString("ascii", 0, 4) === "OggS") {
    return "audio/ogg";
  }

  const ext = path.extname(originalName || "").toLowerCase();
  const byExt = {
    ".webm": "audio/webm",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
  };
  return byExt[ext] || null;
}

/**
 * Persist an uploaded buffer. Tries the public filesystem first (local dev
 * and the Render backend); when the filesystem is read-only (Vercel) the
 * file is stored in the database and served via /api/media/<filename>.
 *
 * @param {{ buffer: Buffer; filename: string; safeFolder: string; mime: string }} input
 */
async function persistUploadedBuffer({ buffer, filename, safeFolder, mime }) {
  try {
    const root = path.join(getPublicRoot(), safeFolder);
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(path.join(root, filename), buffer);
    return `/${safeFolder}/${filename}`.replace(/\/+/g, "/");
  } catch {
    await prisma.uploadedFile.upsert({
      where: { filename },
      update: { data: buffer, mime, size: buffer.length },
      create: { filename, folder: safeFolder, mime, size: buffer.length, data: buffer },
    });
    return `/api/media/${filename}`;
  }
}

/**
 * Save a validated voice note.
 * @param {{ buffer: Buffer; mime: string; originalName?: string; folder?: string }} input
 */
export async function saveUploadedAudio({ buffer, mime, originalName = "", folder = "uploads/chat/voice" }) {
  const detected = detectAudioMime(buffer, mime, originalName);
  if (!detected) {
    throw new Error("Unsupported audio type — use WebM, OGG, WAV, MP3, or M4A");
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    throw new Error(`Audio too large (max ${Math.round(MAX_AUDIO_BYTES / (1024 * 1024))}MB)`);
  }

  const safeFolder = sanitizeUploadFolder(folder);
  const ext = extFromMime(detected, path.extname(originalName || ""));
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
  const relativePath = await persistUploadedBuffer({ buffer, filename, safeFolder, mime: detected });

  return {
    relativePath,
    size: buffer.length,
    type: detected,
  };
}

/**
 * Validate a receipt/document attachment. Images are allowed so customers can
 * attach order screenshots; PDF, TXT, and CSV are supported for invoices and
 * simple statements. Executable/office macro formats are intentionally absent.
 * @param {Buffer} buffer
 * @param {string} [declaredMime]
 * @param {string} [originalName]
 */
export function detectDocumentMime(buffer, declaredMime = "", originalName = "") {
  const imageMime = detectImageMime(buffer, declaredMime, originalName);
  if (imageMime) return imageMime;

  const declared = String(declaredMime || "").toLowerCase();
  if (declared === "application/pdf") return "application/pdf";
  if (declared === "text/csv" || declared === "application/csv") return "text/csv";
  if (declared === "text/plain") return "text/plain";

  if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";

  // Only accept plain text when the bytes contain no NULs; binary files that
  // claim to be text are rejected instead of being served as text/plain.
  const looksLikeText = !buffer.includes(0);
  if (looksLikeText) {
    const ext = path.extname(originalName || "").toLowerCase();
    if (ext === ".pdf") return "application/pdf";
    if (ext === ".csv") return "text/csv";
    if (ext === ".txt") return "text/plain";
  }

  return declared && ALLOWED_DOCUMENT_MIME.has(declared) ? declared : null;
}

/**
 * Save a validated document or order screenshot to private chat storage.
 * @param {{ buffer: Buffer; mime: string; originalName?: string; folder?: string }} input
 */
export async function saveUploadedDocument({
  buffer,
  mime,
  originalName = "",
  folder = "uploads/chat/documents",
}) {
  const detected = detectDocumentMime(buffer, mime, originalName);
  if (!detected) {
    throw new Error("Unsupported document — use an image, PDF, TXT, or CSV file");
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new Error(`Document too large (max ${Math.round(MAX_DOCUMENT_BYTES / (1024 * 1024))}MB)`);
  }

  const safeFolder = sanitizeUploadFolder(folder);
  const ext = extFromMime(detected, path.extname(originalName || ""));
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
  const relativePath = await persistUploadedBuffer({ buffer, filename, safeFolder, mime: detected });

  return {
    relativePath,
    size: buffer.length,
    type: detected,
  };
}

/**
 * @param {{ buffer: Buffer; mime: string; originalName?: string; folder?: string }} input
 */
export async function saveUploadedImage({ buffer, mime, originalName = "", folder = "uploads" }) {
  const detected = detectImageMime(buffer, mime, originalName);
  if (!detected) {
    throw new Error("Unsupported file type — use PNG, JPG, WEBP, GIF, AVIF, or HEIC");
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error(`File too large (max ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))}MB)`);
  }

  const safeFolder = sanitizeUploadFolder(folder);
  const ext = extFromMime(detected, path.extname(originalName || ""));
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
  const relativePath = await persistUploadedBuffer({ buffer, filename, safeFolder, mime: detected });
  return {
    relativePath,
    size: buffer.length,
    type: detected,
  };
}

/**
 * @param {string} ext
 */
export function mimeFromExtension(ext) {
  switch (ext.toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".avif":
      return "image/avif";
    case ".heic":
    case ".heif":
      return "image/heic";
    case ".webm":
      return "audio/webm";
    case ".ogg":
      return "audio/ogg";
    case ".wav":
      return "audio/wav";
    case ".mp3":
      return "audio/mpeg";
    case ".m4a":
      return "audio/mp4";
    case ".pdf":
      return "application/pdf";
    case ".txt":
      return "text/plain; charset=utf-8";
    case ".csv":
      return "text/csv; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

/**
 * Locate a stored upload by bare filename (recursive search under public/).
 * @param {string} filename
 */
export async function findUploadedFile(filename) {
  const safe = path.basename(String(filename || "").trim());
  if (!safe || safe.includes("..") || !isBareUploadFilename(safe)) return null;

  const publicRoot = getPublicRoot();
  const searchRoots = [
    path.join(publicRoot, "uploads"),
    path.join(publicRoot, "products"),
  ];

  /** @type {string[]} */
  const matches = [];

  async function walk(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isFile() && ent.name === safe) {
        matches.push(full);
      } else if (ent.isDirectory()) {
        await walk(full);
      }
    }
  }

  for (const root of searchRoots) {
    await walk(root);
  }

  if (!matches.length) return null;

  const absolute = matches[0];
  const relative = absolute.slice(publicRoot.length).replace(/\\/g, "/");
  return relative.startsWith("/") ? relative : `/${relative}`;
}
