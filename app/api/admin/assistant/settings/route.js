import { z } from "zod";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { requireSessionRoles } from "@/lib/api-auth";
import { recordAdminAudit } from "@/lib/audit";
import {
  ASSISTANT_SETTING_KEYS,
  getAssistantSettings,
  greetingConfig,
} from "@/lib/chat/settings";

export const dynamic = "force-dynamic";

const booleans = new Set([
  "greeting_enabled",
  "follow_up_enabled",
  "escalation_enabled",
  "failed_payment_followup",
]);

const schema = z.object({
  values: z.record(z.string(), z.union([z.string(), z.boolean(), z.number()])),
});

export async function GET() {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;
  const settings = await getAssistantSettings();
  return jsonSuccess({
    settings,
    publicConfig: greetingConfig(settings),
    defaults: {
      greeting_delay_ms: "10000",
      greeting_frequency_hours: "24",
      follow_up_delay_ms: "45000",
    },
  });
}

export async function PUT(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return jsonError("Invalid settings", parsed.error.flatten().fieldErrors, 422);
  }

  const allowed = Object.entries(parsed.data.values).filter(([key]) =>
    ASSISTANT_SETTING_KEYS.includes(key)
  );
  if (!allowed.length) return jsonError("No supported settings supplied", [], 422);

  let normalized;
  try {
    normalized = allowed.map(([key, value]) => {
      let stored = String(value);
      if (booleans.has(key)) stored = stored.toLowerCase() === "true" ? "true" : "false";
      if (key === "support_url" && stored && !/^https?:\/\//i.test(stored)) stored = `https://${stored}`;
      if (key === "support_email" && stored && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stored)) {
        throw new Error("Invalid support email");
      }
      return { key, value: stored.slice(0, 500) };
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Invalid setting", [], 422);
  }

  await prisma.$transaction(
    normalized.map(({ key, value }) =>
      prisma.setting.upsert({
        where: { key },
        create: { key, value, group: "assistant" },
        update: { value, group: "assistant" },
      })
    )
  );

  await recordAdminAudit({
    session: gate.session,
    action: "assistant.settings.update",
    target: "assistant",
    metadata: { keys: normalized.map((entry) => entry.key) },
  });

  return jsonSuccess(await getAssistantSettings());
}
