import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { issueOtp, normalizeIdentifier } from "@/lib/otp";

export const dynamic = "force-dynamic";

const schema = z.object({
  identifier: z.string().min(3).max(160),
  role: z.enum(["customer", "seller", "delivery"]),
});

export async function POST(request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const identifier = normalizeIdentifier(parsed.data.identifier);
    if (!identifier) return jsonError("Enter a valid email or phone number", [], 422);

    const recent = await prisma.otpCode.findFirst({
      where: { identifier, role: parsed.data.role },
      orderBy: { createdAt: "desc" },
    });
    if (recent && Date.now() - recent.createdAt.getTime() < 30_000) {
      return jsonError("Please wait a moment before requesting another code.", [], 429);
    }

    const phone = identifier.startsWith("+") ? identifier : null;
    const email = phone
      ? `${identifier.replace(/\D/g, "")}@phone.marketjunction.local`
      : identifier;

    let name = null;
    if (parsed.data.role === "customer") {
      const row = await prisma.customer.findFirst({
        where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
        select: { name: true },
      });
      if (!row) return jsonError("Account not found", [], 404);
      name = row.name;
    } else if (parsed.data.role === "seller") {
      const row = await prisma.seller.findFirst({
        where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
        select: { name: true },
      });
      if (!row) return jsonError("Account not found", [], 404);
      name = row.name;
    } else {
      const row = await prisma.deliveryCompany.findFirst({
        where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
        select: { name: true },
      });
      if (!row) return jsonError("Account not found", [], 404);
      name = row.name;
    }

    const otp = await issueOtp({ identifier, role: parsed.data.role, name });
    return jsonSuccess({
      resent: true,
      identifier: otp.identifier,
      identifierKind: otp.kind,
      delivery: otp.delivery,
      sent: otp.sent,
      expiresInSeconds: otp.expiresInSeconds,
      ...(otp.devCode ? { devCode: otp.devCode } : {}),
    });
  } catch (error) {
    console.error("[otp/resend]", error);
    return jsonError("Could not resend code", [], 500);
  }
}
