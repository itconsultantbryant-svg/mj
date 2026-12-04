import path from "node:path";
import fs from "node:fs/promises";
import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { resolveChatMediaPath, verifyChatMedia } from "@/lib/chat/media";
import { getPublicRoot, mimeFromExtension } from "@/lib/upload-storage";
import { getUsdLrdRate, lrdToUsd } from "@/lib/exchange-rate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const MEDIA_URL_REFINEMENT = (value) =>
  value.startsWith("/api/chat/media/") ||
  value.startsWith("http://") ||
  value.startsWith("https://");

const DATA_URL_REFINEMENT = (value) =>
  /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(value) &&
  value.length <= 4_000_000;

const imageSchema = z
  .object({
    imageUrl: z.string().min(1).refine(MEDIA_URL_REFINEMENT, {
      message: "imageUrl must be a private chat media URL or absolute URL",
    }).optional(),
    // Direct, non-persisted image payload used when the deployment has no
    // writable disk/object storage. Bounded to stay under request limits.
    dataUrl: z.string().max(4_000_000).refine(DATA_URL_REFINEMENT, {
      message: "dataUrl must be a base64 image data URL",
    }).optional(),
    imagePath: z.string().optional(),
    instructions: z.string().max(2000).optional().default(""),
    groupId: z.string().max(60).optional(),
  })
  .refine((data) => Boolean(data.imageUrl || data.dataUrl), {
    message: "Provide an imageUrl or dataUrl",
  });

const postSchema = z
  .object({
    imageUrl: z.string().min(1).refine(MEDIA_URL_REFINEMENT).optional(),
    dataUrl: z.string().max(4_000_000).refine(DATA_URL_REFINEMENT).optional(),
    imagePath: z.string().optional(),
    images: z.array(imageSchema).min(1).max(8).optional(),
    instructions: z.string().max(4000).optional().default(""),
    visitorKey: z.string().optional(),
    limit: z.coerce.number().min(1).max(20).default(8),
  })
  .refine((data) => Boolean(data.imageUrl || data.dataUrl || data.images?.length), {
    message: "Provide an imageUrl, dataUrl, or images",
  });

const COLORS = [
  "black", "white", "red", "blue", "navy", "green", "grey", "gray",
  "brown", "beige", "yellow", "pink", "purple", "orange", "silver", "gold",
];

const STOP_WORDS = new Set([
  "find", "these", "this", "that", "the", "a", "an", "in", "on", "for",
  "under", "max", "maximum", "less", "than", "below", "about", "around",
  "size", "colour", "color", "price", "looking", "want", "need", "me",
  "please", "show", "same", "similar", "exact", "us", "usd", "lrd", "dollar",
  "dollars", "liberian", "of", "and", "with", "from", "item", "items",
]);

/**
 * Extract a numeric price ceiling from free text like "under US$35".
 * LRD ceilings are converted later using the audited daily rate.
 */
function extractMaxPrice(text) {
  const lower = String(text || "").toLowerCase();
  const lrdMatch = lower.match(/(?:under|max|less than|below)\s*(?:l\s*\$|lrd)\s*(\d+(?:\.\d+)?)/);
  if (lrdMatch) {
    return { value: Number(lrdMatch[1]), currency: "LRD", needsRate: true };
  }
  const match = lower.match(/(?:under|max|maximum|less than|below)\s*(?:us\s*\$|usd|\$|)\s*(\d+(?:\.\d+)?)/);
  return match
    ? { value: Number(match[1]), currency: "USD", needsRate: false }
    : { value: null, currency: null, needsRate: false };
}

function parseConstraints(text) {
  const lower = String(text || "").toLowerCase();
  const price = extractMaxPrice(lower);
  const color = COLORS.find((candidate) =>
    new RegExp(`\\b${candidate}\\b`, "i").test(lower)
  ) || null;
  const sizeMatch = lower.match(/\b(?:size|no\.?)\s*([a-z0-9]+(?:\.[0-9]+)?)\b/i);
  const size = sizeMatch ? sizeMatch[1].toLowerCase() : null;
  const deviceMatch = lower.match(
    /\b(iphone(?:\s+(?:[0-9]+|pro|max|plus|air))?|samsung(?:\s+[a-z0-9]+)?|android|type[\s-]?c|usb[\s-]?c|macbook|ipad|tablet|laptop)\b/i
  );
  const device = deviceMatch ? deviceMatch[1].toLowerCase().replace(/\s+/g, " ") : null;

  const tokens = lower.match(/[a-z0-9]+/g) || [];
  const rawSubjectTerms = tokens.filter((token) => {
    if (STOP_WORDS.has(token) || COLORS.includes(token)) return false;
    if (/^\d+(?:\.[\d]+)?$/.test(token)) return false;
    if (size && token === size) return false;
    if (device && device.includes(token) && token.length > 2) return false;
    return token.length > 2;
  });

  return {
    price,
    color,
    size,
    device,
    subjectTerms: Array.from(new Set(rawSubjectTerms)).slice(0, 6),
  };
}

function singular(word) {
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ses")) return word.slice(0, -2);
  if (word.endsWith("s")) return word.slice(0, -1);
  return word;
}

function buildHaystack(product) {
  return [
    product.name,
    product.description,
    product.shortDescription,
    product.category?.name,
    product.brand?.name,
    ...(product.tags || []).map((tag) => tag.name),
    ...(product.variants || []).map((variant) => {
      try {
        return JSON.stringify(variant.options);
      } catch {
        return "";
      }
    }),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function variantOptionsText(product) {
  return (product.variants || [])
    .map((variant) => {
      try {
        return JSON.stringify(variant.options).toLowerCase();
      } catch {
        return "";
      }
    })
    .join(" ");
}

/** Validate that a private chat-media URL belongs to this visitor. */
function mediaPathFromUrl(imageUrl, visitorKey, imagePath) {
  if (!imageUrl.startsWith("/api/chat/media/")) return null;
  const parsed = new URL(imageUrl, "http://localhost");
  const mediaPath = resolveChatMediaPath(
    parsed.pathname
      .replace(/^\/api\/chat\/media\//, "")
      .split("/")
      .map((segment) => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })
      .join("/")
  );
  const token = parsed.searchParams.get("token");
  if (!mediaPath || !verifyChatMedia(mediaPath, token, visitorKey)) {
    throw new Error("FORBIDDEN_IMAGE");
  }
  if (imagePath && resolveChatMediaPath(imagePath) !== mediaPath) {
    throw new Error("IMAGE_PATH_MISMATCH");
  }
  return mediaPath;
}

/** Read a verified chat upload as a data URL for an external vision model. */
async function mediaDataUrl(mediaPath) {
  if (!mediaPath) return null;
  const absolute = path.join(getPublicRoot(), ...mediaPath.split("/"));
  const stat = await fs.stat(absolute);
  // Keep the outbound model request bounded. Larger photos still work for
  // catalog/text ranking; they are simply not sent for visual comparison.
  if (stat.size > 4 * 1024 * 1024) return null;
  const buffer = await fs.readFile(absolute);
  const mime = mimeFromExtension(path.extname(mediaPath));
  return `data:${mime || "image/jpeg"};base64,${buffer.toString("base64")}`;
}

function normalizeVisionCandidates(data) {
  const raw = Array.isArray(data?.candidates)
    ? data.candidates
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.items)
        ? data.items
        : [];
  return raw
    .map((candidate) => {
      const confidence = Number(candidate.confidence ?? candidate.score ?? 0);
      return {
        productId: candidate.productId || candidate.id || null,
        slug: candidate.slug || null,
        confidence: Number.isFinite(confidence) ? Math.min(Math.max(confidence, 0), 1) : 0,
        groupId: candidate.groupId || null,
        imageIndex: Number.isFinite(Number(candidate.imageIndex)) ? Number(candidate.imageIndex) : null,
        label: String(candidate.label || ""),
      };
    })
    .filter((candidate) => candidate.productId || candidate.slug);
}

/** Ask OpenAI vision to match the photos against the live catalog. */
async function queryOpenAIVision({ inputs, instructions, constraints, catalog }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { used: false, candidates: [], groupSuggestions: [], error: null };

  const model =
    process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";

  const images = inputs
    .map((input) => input.dataUrl || input.imageUrl)
    .filter((url) => typeof url === "string" && /^(data:image\/|https?:\/\/)/i.test(url))
    .slice(0, 6);

  if (!images.length) {
    return { used: false, candidates: [], groupSuggestions: [], error: "no_image_payload" };
  }

  // Keep the prompt bounded while covering the most relevant catalog rows.
  const catalogText = catalog
    .slice(0, 220)
    .map((product) => {
      const tags = (product.tags || []).map((tag) => tag.name).filter(Boolean).join(", ");
      return [
        product.slug,
        product.name,
        product.category?.name || "",
        product.brand?.name || "",
        tags,
      ]
        .filter(Boolean)
        .join(" | ");
    })
    .join("\n");

  const hint = [
    constraints?.color ? `colour: ${constraints.color}` : "",
    constraints?.size ? `size: ${constraints.size}` : "",
    constraints?.device ? `device: ${constraints.device}` : "",
    constraints?.subjectTerms?.length
      ? `keywords: ${constraints.subjectTerms.join(", ")}`
      : "",
    instructions ? `customer notes: ${instructions}` : "",
  ]
    .filter(Boolean)
    .join("; ");

  const prompt = [
    "You match customer photos to products in a live online store catalog.",
    "Only use slugs that appear in the catalog list. Never invent products.",
    "Compare shape, colour, material, visible text/logo, and category.",
    "Confidence must reflect how certain the visual match is (0 to 1).",
    "Return strict JSON with this shape:",
    '{"candidates":[{"slug":"catalog-slug","confidence":0.0,"label":"short reason"}]}',
    "Return at most 8 candidates. Return an empty array if nothing is close.",
    hint ? `Customer constraints — ${hint}` : "",
    "Catalog:",
    catalogText,
  ]
    .filter(Boolean)
    .join("\n");

  const content = [
    { type: "text", text: prompt },
    ...images.map((url) => ({ type: "image_url", image_url: { url } })),
  ];

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 700,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (!response.ok) throw new Error(`openai returned ${response.status}`);
    const payload = await response.json();
    const text = payload?.choices?.[0]?.message?.content || "{}";
    const data = JSON.parse(text);
    return {
      used: true,
      candidates: normalizeVisionCandidates(data),
      groupSuggestions: Array.isArray(data?.groups) ? data.groups : [],
      error: null,
    };
  } catch (error) {
    return {
      used: false,
      candidates: [],
      groupSuggestions: [],
      error: error instanceof Error ? error.message : "vision model unavailable",
    };
  }
}

/** Call an optional external visual-similarity service. */
async function queryVisionModel({ inputs, instructions, constraints, catalog }) {
  const endpoint = process.env.IMAGE_SEARCH_MODEL_ENDPOINT;
  if (!endpoint) {
    return queryOpenAIVision({ inputs, instructions, constraints, catalog });
  }

  const images = [];
  for (const [index, input] of inputs.entries()) {
    images.push({
      index,
      groupId: input.groupId || null,
      instructions: input.instructions || "",
      imageUrl: input.dataUrl || input.imageUrl,
    });
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.IMAGE_SEARCH_MODEL_TOKEN
          ? { Authorization: `Bearer ${process.env.IMAGE_SEARCH_MODEL_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ instructions, constraints, images }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`model returned ${response.status}`);
    const data = await response.json();
    return {
      used: true,
      candidates: normalizeVisionCandidates(data),
      groupSuggestions: Array.isArray(data?.groups) ? data.groups : [],
      error: null,
    };
  } catch (error) {
    return {
      used: false,
      candidates: [],
      groupSuggestions: [],
      error: error instanceof Error ? error.message : "vision model unavailable",
    };
  }
}

function buildGroups(inputs, vision, constraints) {
  const overrides = new Map();
  for (const group of vision.groupSuggestions || []) {
    if (!Array.isArray(group.imageIndexes)) continue;
    for (const index of group.imageIndexes) overrides.set(Number(index), group.id || "item-1");
  }

  const groups = new Map();
  inputs.forEach((input, index) => {
    const id = overrides.get(index) || input.groupId || `item-${index + 1}`;
    if (!groups.has(id)) {
      groups.set(id, {
        id,
        imageIndexes: [],
        instructions: [],
        source: overrides.has(index) ? "model" : "customer",
      });
    }
    const group = groups.get(id);
    group.imageIndexes.push(index + 1);
    if (input.instructions) group.instructions.push(input.instructions);
  });

  return Array.from(groups.values()).map((group, index) => ({
    ...group,
    label:
      group.imageIndexes.length > 1
        ? `Item ${index + 1} · ${group.imageIndexes.length} angles`
        : `Item ${index + 1}`,
    constraints: {
      color: constraints.color,
      size: constraints.size,
      device: constraints.device,
    },
  }));
}

/**
 * Chat image search.
 *
 * Multiple photos can be grouped as the same item (different angles) or split
 * as separate items. Hard constraints (size and device compatibility) are
 * never confirmed unless active catalog data states them, even when a vision
 * model returns a visually similar product.
 */
export async function POST(request) {
  try {
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) return jsonError("Missing visitor key", [], 400);

    await resolveVisitor(visitorKey, null);

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON body", [], 400);
    }

    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid request", parsed.error.flatten().fieldErrors, 422);
    }

    const data = parsed.data;
    const rawInputs = data.images?.length
      ? data.images
      : [
          {
            imageUrl: data.imageUrl,
            dataUrl: data.dataUrl,
            imagePath: data.imagePath,
            instructions: data.instructions,
            groupId: "item-1",
          },
        ];

    let inputs;
    try {
      inputs = rawInputs.map((input) => {
        // Direct data URLs are analysed in-memory and never written to disk.
        const mediaPath = input.dataUrl
          ? null
          : mediaPathFromUrl(input.imageUrl, visitorKey, input.imagePath);
        return {
          imageUrl: input.imageUrl,
          dataUrl: input.dataUrl || null,
          imagePath: input.imagePath || mediaPath,
          mediaPath,
          instructions: input.instructions || "",
          groupId: input.groupId || undefined,
        };
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "FORBIDDEN_IMAGE";
      if (message === "IMAGE_PATH_MISMATCH") {
        return jsonError("Image path does not match the uploaded image", [], 403);
      }
      return jsonError("This image is not available to your session", [], 403);
    }

    const combinedInstructions = [
      data.instructions,
      ...inputs.map((input) => input.instructions).filter(Boolean),
    ]
      .filter(Boolean)
      .join(" ");
    const constraints = parseConstraints(combinedInstructions);

    let rateInfo = null;
    let priceCeilingUsd = constraints.price.value;
    if (constraints.price.currency === "LRD" && constraints.price.value != null) {
      try {
        const rate = await getUsdLrdRate();
        priceCeilingUsd = lrdToUsd(constraints.price.value, rate.rate);
        rateInfo = { ...rate, requestedLrd: constraints.price.value, convertedUsd: priceCeilingUsd };
      } catch (error) {
        priceCeilingUsd = null;
        rateInfo = {
          unavailable: true,
          requestedLrd: constraints.price.value,
          error: error instanceof Error ? error.message : "Exchange rate unavailable",
        };
      }
    }

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        ...(priceCeilingUsd != null ? { price: { lte: priceCeilingUsd } } : {}),
      },
      include: {
        category: { select: { name: true, slug: true } },
        brand: { select: { name: true, slug: true } },
        seller: { select: { shopName: true, shopSlug: true } },
        tags: { select: { name: true, slug: true } },
        variants: {
          where: { isActive: true },
          select: { options: true, stock: true, price: true },
        },
      },
      orderBy: [{ totalSold: "desc" }, { createdAt: "desc" }],
      take: 400,
    });

    if (process.env.IMAGE_SEARCH_MODEL_ENDPOINT || process.env.OPENAI_API_KEY) {
      for (const input of inputs) {
        if (!input.dataUrl) {
          input.dataUrl = await mediaDataUrl(input.mediaPath).catch(() => null);
        }
      }
    }
    const vision = await queryVisionModel({
      inputs,
      instructions: combinedInstructions,
      constraints,
      catalog: products,
    });
    const groups = buildGroups(inputs, vision, constraints);

    const candidatesByProduct = new Map();
    const candidatesBySlug = new Map();
    for (const candidate of vision.candidates) {
      if (candidate.productId) candidatesByProduct.set(candidate.productId, candidate);
      if (candidate.slug) candidatesBySlug.set(candidate.slug, candidate);
    }

    const scored = products.map((product) => {
      const haystack = buildHaystack(product);
      const variantText = variantOptionsText(product);
      const subjectMatches = constraints.subjectTerms.filter((term) => {
        const single = singular(term);
        return haystack.includes(term) || haystack.includes(single);
      });
      const hasSubjectConstraint = constraints.subjectTerms.length > 0;
      const subjectOk = !hasSubjectConstraint || subjectMatches.length > 0;
      const colorOk = !constraints.color || haystack.includes(constraints.color);
      const sizeOk =
        !constraints.size ||
        haystack.includes(constraints.size) ||
        variantText.includes(constraints.size);
      const deviceOk =
        !constraints.device ||
        haystack.includes(constraints.device) ||
        haystack.includes(constraints.device.replace(/\s+/g, "-")) ||
        (constraints.device.includes("iphone") && haystack.includes("usb-c"));

      const candidate = candidatesByProduct.get(product.id) || candidatesBySlug.get(product.slug) || null;
      const visualConfirmed = Boolean(vision.used && candidate && candidate.confidence >= 0.82);
      const stockOk = product.stockQuantity > 0;
      const hardConstraintsOk = subjectOk && colorOk && sizeOk && deviceOk;
      const compatibilityOk = sizeOk && deviceOk;
      const hasTextConstraints = Boolean(
        constraints.subjectTerms.length ||
          constraints.color ||
          constraints.size ||
          constraints.device
      );

      // A photo can only produce a confirmed match when BOTH the visual model
      // is confident and active catalog data confirms size/device constraints.
      // Without a visual model, never claim an exact visual match: text and
      // catalog evidence can only produce a "Looks similar" review item.
      const exactOk = visualConfirmed && hardConstraintsOk;
      const similarOk =
        subjectOk &&
        compatibilityOk &&
        (visualConfirmed || (hasTextConstraints && !vision.used));

      let label = "Alternatives";
      let requiresConfirmation = true;
      let matchNote = "Useful alternative — your exact constraints were not confirmed.";

      if (exactOk) {
        label = "Exact match";
        requiresConfirmation = false;
        matchNote = vision.used
          ? "Visual model and active catalog details confirm your description and compatibility constraints."
          : "Catalog details confirm your description, price, and compatibility constraints.";
      } else if (similarOk) {
        label = "Looks similar";
        requiresConfirmation = true;
        const missing = [
          !colorOk ? "colour" : null,
          !sizeOk ? "size" : null,
          !deviceOk ? "device compatibility" : null,
          visualConfirmed ? null : vision.used ? "visual confirmation" : null,
        ].filter(Boolean);
        matchNote = missing.length
          ? `Similar item, but ${missing.join(" and ")} not confirmed. Review before adding to cart.`
          : "Similar item based on your description.";
      }

      return {
        product,
        candidate,
        label,
        requiresConfirmation,
        matchNote,
        subjectOk,
        compatibilityOk,
        stockOk,
        score:
          subjectMatches.length * 10 +
          (hardConstraintsOk ? 5 : 0) +
          (candidate ? Math.round(candidate.confidence * 20) : 0) +
          (stockOk ? 1 : 0),
      };
    });

    const confirmed = scored
      .filter((entry) => entry.score >= 10 && !entry.requiresConfirmation && entry.stockOk)
      .sort((a, b) => b.score - a.score)
      .slice(0, data.limit);

    const similar = scored
      .filter(
        (entry) =>
          entry.requiresConfirmation &&
          entry.compatibilityOk &&
          entry.subjectOk &&
          entry.stockOk &&
          !confirmed.some((c) => c.product.id === entry.product.id)
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, data.limit);

    const soldOut = scored
      .filter((entry) => !entry.stockOk && (entry.label === "Exact match" || entry.label === "Looks similar"))
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.min(data.limit, 4));

    let alternatives = [];
    if (confirmed.length === 0 && similar.length === 0 && soldOut.length === 0) {
      alternatives = scored
        .filter((entry) => entry.stockOk)
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.min(data.limit, 6));
    }

    function toResult(entry, forcedLabel) {
      const product = entry.product;
      const groupId = entry.candidate?.groupId || groups[0]?.id || null;
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        currency: "USD",
        stock: product.stockQuantity,
        available: entry.stockOk,
        matchLabel: forcedLabel || entry.label,
        matchNote: entry.matchNote,
        requiresConfirmation: entry.requiresConfirmation,
        hasVariants: product.variants.length > 0,
        hasSizeConstraint: Boolean(constraints.size),
        hasDeviceConstraint: Boolean(constraints.device),
        groupId,
        visualConfidence: entry.candidate?.confidence ?? null,
        image: product.thumbnail,
        category: product.category?.name,
        brand: product.brand?.name,
        seller: product.seller?.shopName,
        sellerSlug: product.seller?.shopSlug,
        url: `/products/${product.slug}`,
      };
    }

    const results = [...confirmed, ...similar].map((entry) => toResult(entry));
    const soldOutResults = soldOut.map((entry) => toResult(entry, "Sold out"));
    const alternativeResults = alternatives.map((entry) => toResult(entry, "Alternatives"));

    const noteParts = [];
    if (!vision.used) {
      noteParts.push(
        vision.error
          ? `Visual similarity model failed (${vision.error}). Results use your instructions and live catalog details; none are confirmed as exact visual matches.`
          : "Visual similarity model not configured — results use your instructions and live catalog details. None are confirmed as exact visual matches; review before adding."
      );
      if (
        constraints.subjectTerms.length === 0 &&
        !constraints.color &&
        !constraints.size &&
        !constraints.device
      ) {
        noteParts.push(
          "Add a short description (item, colour, size, or device/model) or configure the visual search model to narrow these results."
        );
      }
    }
    if (rateInfo?.unavailable) {
      noteParts.push(`LRD budget could not be converted: ${rateInfo.error}`);
    } else if (rateInfo) {
      noteParts.push(
        `LRD budget converted at ${rateInfo.rate} LRD/USD (${rateInfo.source}, fetched ${new Date(rateInfo.fetchedAt).toLocaleString()}).`
      );
      if (rateInfo.stale) noteParts.push("This rate is stale — refresh the admin override before relying on the quote.");
    }
    if (groups.length > 1) {
      noteParts.push(
        `${groups.length} photo groups detected: ${groups.map((group) => group.label).join(", ")}.`
      );
    } else if (groups[0]?.imageIndexes.length > 1) {
      noteParts.push(`Photos ${groups[0].imageIndexes.join(", ")} are grouped as the same item from different angles.`);
    }
    if (constraints.size || constraints.device) {
      noteParts.push(
        "Size and device compatibility are only confirmed when the listing states them; unconfirmed items are labeled for review."
      );
    }

    // Analytics stores constraints and counts only — never uploaded images.
    void prisma.userInteraction
      .create({
        data: {
          visitorKey,
          eventType: "assistant_image_search",
          path: "/assistant",
          metadata: JSON.stringify({
            imageCount: inputs.length,
            groupCount: groups.length,
            color: constraints.color,
            size: constraints.size,
            device: constraints.device,
            maxPriceUsd: priceCeilingUsd,
            maxPriceCurrency: constraints.price.currency,
            hasVision: vision.used,
            resultCount: results.length,
          }),
        },
      })
      .catch(() => {});

    return jsonSuccess({
      imageUrl: inputs[0].imageUrl,
      instructions: combinedInstructions,
      images: inputs.map((input, index) => ({
        index: index + 1,
        imageUrl: input.imageUrl,
        groupId: groups.find((group) => group.imageIndexes.includes(index + 1))?.id || null,
      })),
      groups,
      constraints: {
        color: constraints.color,
        size: constraints.size,
        device: constraints.device,
        maxPriceUsd: priceCeilingUsd,
        maxPriceCurrency: constraints.price.currency,
      },
      exchangeRate: rateInfo,
      hasVision: vision.used,
      visionConfigured: Boolean(
        process.env.IMAGE_SEARCH_MODEL_ENDPOINT || process.env.OPENAI_API_KEY,
      ),
      results,
      soldOut: soldOutResults,
      alternatives: alternativeResults,
      total: results.length + soldOutResults.length + alternativeResults.length,
      note: noteParts.join(" ") || "Results ranked by visual similarity and your constraints.",
    });
  } catch (e) {
    console.error("[chat/image-search]", e);
    return jsonError("Image search failed", [], 500);
  }
}
