import { jsonSuccess } from "@/lib/api-response";
import { getAssistantSettings, greetingConfig } from "@/lib/chat/settings";

export const dynamic = "force-dynamic";

/** Public, non-sensitive greeting timing for the storefront assistant. */
export async function GET() {
  const settings = await getAssistantSettings();
  return jsonSuccess(greetingConfig(settings));
}
