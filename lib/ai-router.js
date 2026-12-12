/**
 * OpenRouter chat completions with model rotation.
 *
 * Models are tried in order; a model that returns 401/402/403/404/429/5xx
 * (credit exhausted, rate-limited, or unavailable) is put on cooldown and
 * the next model is tried. Cooldowns are kept in-memory per instance and
 * expire automatically, so traffic rotates back once a model recovers.
 * Override the model list with OPENROUTER_MODELS (comma-separated).
 */

const DEFAULT_MODELS = [
  "scaledown/toolcall:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
];

const COOLDOWN_MS = 10 * 60 * 1000;

/** @type {Map<string, number>} model -> cooldown-until timestamp (ms) */
const cooldowns = new Map();

export function getOpenRouterModels() {
  const configured = process.env.OPENROUTER_MODELS?.split(",").map((s) => s.trim()).filter(Boolean);
  return configured?.length ? configured : DEFAULT_MODELS;
}

function coolingDown(model) {
  const until = cooldowns.get(model) || 0;
  if (until && until > Date.now()) return true;
  if (until) cooldowns.delete(model);
  return false;
}

/**
 * @param {{ messages: { role: string; content: string }[]; temperature?: number; maxTokens?: number; timeoutMs?: number }} input
 * @returns {Promise<{ text: string; model: string } | null>}
 */
export async function chatCompletion({ messages, temperature = 0.4, maxTokens = 700, timeoutMs = 30000 }) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const models = getOpenRouterModels();
  const ordered = [...models.filter((m) => !coolingDown(m)), ...models.filter((m) => coolingDown(m))];

  for (const model of ordered) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": "https://marketjunctionlib.store",
          "X-Title": "Market Junction",
        },
        body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.ok) {
        const data = await res.json().catch(() => null);
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) return { text, model };
        cooldowns.set(model, Date.now() + COOLDOWN_MS);
        continue;
      }

      const detail = await res.text().catch(() => "");
      console.warn(`[ai-router] ${model} failed (${res.status})`, detail.slice(0, 200));
      cooldowns.set(model, Date.now() + COOLDOWN_MS);
    } catch (error) {
      console.warn(`[ai-router] ${model} error`, error instanceof Error ? error.message : error);
      cooldowns.set(model, Date.now() + COOLDOWN_MS);
    }
  }

  return null;
}
