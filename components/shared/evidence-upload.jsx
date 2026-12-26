"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveMediaUrl } from "@/lib/upload-url";
import { uploadImageFile } from "@/lib/upload-client";

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif,image/heic,image/heif";

/**
 * Upload up to `max` evidence photos and return their stored paths.
 * @param {{
 *   value: string[];
 *   onChange: (urls: string[]) => void;
 *   folder?: string;
 *   max?: number;
 *   disabled?: boolean;
 * }} props
 */
export function EvidenceUpload({ value, onChange, folder = "support", max = 5, disabled = false }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    const remaining = max - value.length;
    if (remaining <= 0) {
      toast.error(`You can attach up to ${max} photos`);
      return;
    }
    setUploading(true);
    const added = [];
    try {
      for (const file of files.slice(0, remaining)) {
        const path = await uploadImageFile(file, folder);
        if (path) added.push(path);
      }
      if (added.length) {
        onChange([...value, ...added]);
        toast.success(added.length > 1 ? `${added.length} photos attached` : "Photo attached");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(url) {
    onChange(value.filter((u) => u !== url));
  }

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {value.map((url) => (
            <div
              key={url}
              className="group relative h-16 w-16 overflow-hidden rounded-lg border bg-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={resolveMediaUrl(url)} alt="Attached evidence" className="h-full w-full object-cover" />
              {!disabled ? (
                <button
                  type="button"
                  onClick={() => remove(url)}
                  aria-label="Remove attachment"
                  className="absolute right-0.5 top-0.5 rounded-full bg-background/90 p-0.5 text-destructive shadow"
                >
                  <X className="h-3 w-3" aria-hidden />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
      {!disabled ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading || value.length >= max}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus className="mr-1.5 h-3.5 w-3.5" aria-hidden />
            {uploading ? "Uploading…" : value.length ? `Add more (${value.length}/${max})` : "Attach photos"}
          </Button>
        </>
      ) : null}
    </div>
  );
}

/**
 * Read-only gallery for message/ticket attachments.
 * @param {{ urls?: string[]; className?: string }} props
 */
export function AttachmentGallery({ urls, className = "" }) {
  if (!urls?.length) return null;
  return (
    <div className={`mt-2 flex flex-wrap gap-2 ${className}`}>
      {urls.map((url) => (
        <a
          key={url}
          href={resolveMediaUrl(url)}
          target="_blank"
          rel="noopener noreferrer"
          className="block h-20 w-20 overflow-hidden rounded-lg border bg-muted transition hover:ring-2 hover:ring-primary/40"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={resolveMediaUrl(url)} alt="Evidence attachment" className="h-full w-full object-cover" />
        </a>
      ))}
    </div>
  );
}
