"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Image as ImageIcon, Loader2, Package, Search, Store, X } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";
import { resolveMediaUrl } from "@/lib/upload-url";
import { getVisitorKey } from "@/lib/analytics/track-client";
import { cn } from "@/lib/utils";

/**
 * Live search for products and stores with clickable results, plus real-time
 * image/camera search against the live catalog.
 */
export function StorefrontSearchBar({ className, inputClassName, placeholder = "Search products and stores…" }) {
  const router = useRouter();
  const listId = useId();
  const wrapRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ products: [], stores: [] });
  const debounced = useDebounce(q.trim(), 280);

  const [imageBusy, setImageBusy] = useState(false);
  const [imagePreview, setImagePreview] = useState("");
  const [imageResults, setImageResults] = useState([]);
  const [imageNote, setImageNote] = useState("");
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    if (!debounced || debounced.length < 2) {
      setResults({ products: [], stores: [] });
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/search/unified?q=${encodeURIComponent(debounced)}&limit=6`)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success) {
          setResults({
            products: json.data?.products || [],
            stores: json.data?.stores || [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) setResults({ products: [], stores: [] });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debounced]);

  useEffect(() => {
    function onDocClick(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  function submit(e) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  }

  async function runImageSearch(file) {
    if (!file || !file.type?.startsWith("image/")) return;
    const vk = getVisitorKey();
    setOpen(true);
    setImageBusy(true);
    setImageError("");
    setImageResults([]);
    setImageNote("");
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    try {
      if (!vk) throw new Error("Your session is still starting. Please try again.");
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      if (q.trim()) uploadForm.append("instructions", q.trim());
      const uploadRes = await fetch("/api/chat/upload", {
        method: "POST",
        headers: { "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: uploadForm,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadJson.success) throw new Error(uploadJson.error || "Image upload failed");

      const searchRes = await fetch("/api/chat/image-search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Visitor-Key": vk },
        credentials: "same-origin",
        body: JSON.stringify({
          imageUrl: uploadJson.data.url,
          imagePath: uploadJson.data.path,
          instructions: q.trim(),
          visitorKey: vk,
          limit: 8,
        }),
      });
      const searchJson = await searchRes.json();
      if (!searchJson.success) throw new Error(searchJson.error || "Image search failed");
      const data = searchJson.data;
      const combined = [
        ...(data.results || []),
        ...(data.alternatives || []),
        ...(data.soldOut || []),
      ];
      const seen = new Set();
      const deduped = combined.filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
      setImageResults(deduped);
      setImageNote(data.note || "");
      if (deduped.length === 0) setImageError("No matching products found. Try another photo or add a short description.");
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Image search failed");
    } finally {
      setImageBusy(false);
    }
  }

  function onFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void runImageSearch(file);
  }

  function clearImage() {
    setImageResults([]);
    setImageNote("");
    setImageError("");
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return "";
    });
  }

  const hasResults = results.products.length > 0 || results.stores.length > 0;
  const hasImageMode = Boolean(imagePreview);
  const showPanel = open && (debounced.length >= 2 || hasImageMode);

  return (
    <div ref={wrapRef} className={cn("relative w-full", className)}>
      <form onSubmit={submit} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
        <input
          name="q"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showPanel}
          aria-controls={listId}
          className={cn(
            "h-10 w-full rounded-lg border border-input bg-background py-2 pl-9 pr-24 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            inputClassName
          )}
        />
        <div className="absolute right-1 flex items-center gap-0.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange}
            aria-label="Search by image upload"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={onFileChange}
            aria-label="Search by camera photo"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary"
            aria-label="Search by image"
            title="Search by image"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary"
            aria-label="Search with camera"
            title="Search with camera"
          >
            <Camera className="h-4 w-4" />
          </button>
          {loading || imageBusy ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <button
              type="submit"
              className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
            >
              Go
            </button>
          )}
        </div>
      </form>

      {showPanel ? (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[min(70vh,440px)] overflow-y-auto rounded-xl border bg-popover p-2 shadow-xl"
        >
          {hasImageMode ? (
            <div className="mb-2 rounded-lg border border-primary/15 bg-primary/5 p-2">
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imagePreview} alt="Image search preview" className="h-12 w-12 rounded-md object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-primary">
                    {imageBusy ? "Searching the live catalog…" : "Image search results"}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {q.trim() ? `“${q.trim()}”` : "Visual matches from products in stock"}
                  </p>
                </div>
                <button type="button" onClick={clearImage} className="rounded-md p-1 hover:bg-muted" aria-label="Clear image search">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : null}

          {imageBusy ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Matching your photo to products…
            </div>
          ) : null}

          {!imageBusy && imageError ? (
            <p className="px-3 py-4 text-center text-sm text-destructive">{imageError}</p>
          ) : null}

          {!imageBusy && imageNote ? (
            <p className="px-3 pb-2 text-[11px] leading-relaxed text-muted-foreground">{imageNote}</p>
          ) : null}

          {imageResults.length > 0 ? (
            <div>
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Products from your photo
              </p>
              <ul className="space-y-1">
                {imageResults.map((product) => (
                  <li key={product.id}>
                    <Link
                      href={product.url || `/products/${product.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveMediaUrl(product.image) || "/placeholder-product.svg"}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          ${Number(product.price).toFixed(2)}
                          {product.seller ? ` · ${product.seller}` : ""}
                          {product.matchLabel ? ` · ${product.matchLabel}` : ""}
                        </p>
                      </div>
                      <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {!hasImageMode && !loading && !hasResults ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">No products or stores found.</p>
          ) : null}

          {!hasImageMode && results.stores.length > 0 ? (
            <div className="mb-2">
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stores</p>
              <ul className="space-y-1">
                {results.stores.map((store) => (
                  <li key={store.id}>
                    <Link
                      href={`/shop/${store.shopSlug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                        {store.shopLogo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={resolveMediaUrl(store.shopLogo)} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Store className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{store.shopName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[store.shopCity, store.shopCounty].filter(Boolean).join(" · ") ||
                            `${store._count?.products ?? 0} products`}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {!hasImageMode && results.products.length > 0 ? (
            <div>
              <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Products</p>
              <ul className="space-y-1">
                {results.products.map((product) => (
                  <li key={product.id}>
                    <Link
                      href={`/products/${product.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveMediaUrl(product.thumbnail) || "/placeholder-product.svg"}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          ${product.price?.toFixed(2)}
                          {product.seller?.shopName ? ` · ${product.seller.shopName}` : ""}
                        </p>
                      </div>
                      <Package className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {!hasImageMode && debounced.length >= 2 ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push(`/search?q=${encodeURIComponent(debounced)}`);
              }}
              className="mt-2 w-full rounded-lg border border-dashed py-2 text-center text-sm font-medium text-primary hover:bg-primary/5"
            >
              View all results for “{debounced}”
            </button>
          ) : null}

          {!hasImageMode && !debounced ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">
              Tip: tap the camera icon to search with a photo.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
