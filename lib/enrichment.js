import { prisma } from "@/lib/prisma";
import { chatCompletion } from "@/lib/ai-router";

/**
 * Opt-in enrichment: with explicit customer consent and a self-declared
 * public handle, we look up PUBLIC web presence to infer broad shopping
 * categories (e.g. "fashion", "football") used only for recommendations.
 *
 * Guardrails:
 * - Runs only when enrichmentOptIn === true and a handle is declared.
 * - Uses public search snippets (DuckDuckGo HTML), never private/logged-in
 *   scraping and never account passwords.
 * - Stores coarse category tags only — no raw posts, quotes, or profiles.
 * - Opting out deletes the stored profile immediately (preferences API).
 */

const CATEGORY_KEYWORDS = [
  { tag: "fashion", words: ["fashion", "style", "outfit", "dress", "sneaker", "shoe", "brand ambassador", "clothing"] },
  { tag: "beauty", words: ["beauty", "makeup", "skincare", "cosmetic", "hair", "glow"] },
  { tag: "electronics", words: ["tech", "gadget", "phone", "iphone", "android", "camera", "headphone", "laptop"] },
  { tag: "football", words: ["football", "soccer", "premier league", "champions league", "arsenal", "chelsea", "manchester", "barcelona"] },
  { tag: "music", words: ["music", "artist", "dj ", "playlist", "concert", "album"] },
  { tag: "food", words: ["foodie", "restaurant", "cuisine", "recipe", "chef", "coffee"] },
  { tag: "fitness", words: ["fitness", "gym", "workout", "running", "training", "yoga"] },
  { tag: "home", words: ["home decor", "interior", "furniture", "homedecor"] },
  { tag: "gaming", words: ["gaming", "gamer", "playstation", "xbox", "esports", "fortnite", "fifa"] },
  { tag: "business", words: ["business", "entrepreneur", "startup", "marketing", "ecommerce", "seller"] },
];

/**
 * @param {string} raw
 */
export function normalizeSocialHandle(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?(twitter\.com|x\.com|instagram\.com|facebook\.com|tiktok\.com|linkedin\.com|youtube\.com)\//i, "")
    .replace(/^@/, "")
    .split(/[/?#\s]/)[0]
    .trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 80) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(cleaned)) return null;
  return cleaned;
}

function inferTags(text) {
  const haystack = String(text || "").toLowerCase();
  const tags = [];
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.words.some((w) => haystack.includes(w))) tags.push(entry.tag);
  }
  return tags.slice(0, 4);
}

async function publicSearchSnippets(handle, name) {
  const query = `${handle} ${name || ""}`.trim();
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "MarketJunction/1.0 (+https://marketjunctionlib.store)" },
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!res.ok) return "";
  const html = await res.text();
  const snippets = [...html.matchAll(/class="result__snippet"[^>]*>(.*?)<\/a>/gs)]
    .map((m) => m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    .slice(0, 8)
    .join(" ");
  return snippets.slice(0, 3000);
}

/**
 * Refresh (or clear) the stored enrichment profile for a customer.
 * @param {string} customerId
 */
export async function refreshEnrichmentProfile(customerId) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { enrichmentOptIn: true, socialHandle: true, name: true },
  });
  if (!customer?.enrichmentOptIn || !customer.socialHandle) return null;

  const handle = normalizeSocialHandle(customer.socialHandle);
  if (!handle) return null;

  const text = await publicSearchSnippets(handle, customer.name).catch(() => "");
  let tags = inferTags(text);

  if (!tags.length) {
    const routed = await chatCompletion({
      messages: [
        {
          role: "system",
          content:
            "You infer broad shopping-interest categories from public profile text. Reply with a JSON array of up to 4 short lowercase category words from: fashion, beauty, electronics, football, music, food, fitness, home, gaming, business. If unsure, reply []. Never include personal details.",
        },
        { role: "user", content: text || handle },
      ],
      temperature: 0.2,
      maxTokens: 80,
    }).catch(() => null);

    if (routed?.text) {
      try {
        const parsed = JSON.parse(routed.text.replace(/```json|```/g, "").trim());
        if (Array.isArray(parsed)) {
          tags = parsed
            .map((t) => String(t).toLowerCase().trim())
            .filter((t) => /^[a-z][a-z -]{1,24}$/.test(t))
            .slice(0, 4);
        }
      } catch {
        /* keep keyword tags */
      }
    }
  }

  const profile = {
    handle,
    interests: tags,
    source: text ? "public-web" : "handle-only",
    refreshedAt: new Date().toISOString(),
  };

  await prisma.customer.update({
    where: { id: customerId },
    data: { enrichmentProfile: profile, enrichmentUpdatedAt: new Date() },
  });

  return profile;
}

/**
 * Category tags to blend into recommendations (empty unless opted in).
 * @param {{ enrichmentProfile?: unknown }} customer
 */
export function enrichmentInterests(customer) {
  const profile = customer?.enrichmentProfile;
  if (!profile || typeof profile !== "object") return [];
  const tags = Array.isArray(profile.interests) ? profile.interests : [];
  return tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 4);
}
