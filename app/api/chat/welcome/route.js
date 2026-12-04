import { auth } from "@/lib/auth";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { buildChatContext } from "@/lib/chat/context";
import { resolveVisitor, VISITOR_COOKIE } from "@/lib/chat/visitor";
import { SITE_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await auth();
    const headerKey = request.headers.get("x-visitor-key");
    const cookieKey = request.cookies.get(VISITOR_COOKIE)?.value;
    const visitorKey = headerKey || cookieKey;
    if (!visitorKey) return jsonError("Missing visitor key", [], 400);

    const customerId =
      session?.user?.role === "customer" ? session.user.id : null;
    const customerName = session?.user?.name ?? null;

    await resolveVisitor(visitorKey, customerId);

    const ctx = await buildChatContext({
      visitorKey,
      customerId,
      customerName,
      customerEmail: session?.user?.email ?? null,
    });

    const returning = Boolean(ctx.user.hasBrowsingHistory);

    const firstName = customerName ? customerName.split(" ")[0] : null;
    let greeting = `Hi${firstName ? ` ${firstName}` : ""}! I'm your ${SITE_NAME} assistant.`;
    if (returning) {
      greeting += " Welcome back — I can suggest items based on what you've browsed before.";
    } else {
      greeting += " Tell me what you're looking for and I'll search the live catalog, or ask me about orders and how to use the shop.";
    }

    return jsonSuccess({
      greeting,
      returning,
      // New visitors get no product suggestions until they browse or search.
      recommendations: returning ? ctx.recommendations : [],
      behaviorSummary: ctx.user.behaviorSummary,
    });
  } catch (e) {
    console.error("[chat/welcome]", e);
    return jsonError("Could not load welcome", [], 500);
  }
}
