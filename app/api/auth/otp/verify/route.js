import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { verifyOtp, normalizeIdentifier } from "@/lib/otp";

export const dynamic = "force-dynamic";

const schema = z.object({
  identifier: z.string().min(3).max(160),
  role: z.enum(["customer", "seller", "delivery"]),
  code: z.string().min(4).max(10),
});

const REASON_MESSAGES = {
  invalid_identifier: "Enter the email or phone number you registered with.",
  invalid_role: "Unknown account type.",
  invalid_code: "That code is not correct. Check the 6 digits and try again.",
  expired: "That code has expired. Request a new one.",
  too_many_attempts: "Too many incorrect attempts. Request a new code.",
};

export async function POST(request) {
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const { identifier, role, code } = parsed.data;
    const result = await verifyOtp({ identifier, role, code });
    if (!result.ok) {
      return jsonError(REASON_MESSAGES[result.reason] || "Verification failed", [], 400);
    }

    const normalized = result.identifier;
    const phone = normalized.startsWith("+") ? normalized : null;
    const email = phone
      ? `${normalized.replace(/\D/g, "")}@phone.marketjunction.local`
      : normalized;

    if (role === "customer") {
      const customer = await prisma.customer.findFirst({
        where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
        select: { id: true, name: true },
      });
      if (!customer) return jsonError("Account not found", [], 404);
      await prisma.customer.update({
        where: { id: customer.id },
        data: { emailVerifiedAt: new Date() },
      });
      return jsonSuccess({
        verified: true,
        role,
        identifier: normalized,
        name: customer.name,
        message: "Account verified. Sign in with your password.",
      });
    }

    if (role === "seller") {
      const seller = await prisma.seller.findFirst({
        where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
        select: { id: true, name: true, shopName: true },
      });
      if (!seller) return jsonError("Account not found", [], 404);
      await prisma.seller.update({
        where: { id: seller.id },
        data: { accountVerifiedAt: new Date() },
      });
      return jsonSuccess({
        verified: true,
        role,
        identifier: normalized,
        name: seller.name,
        shopName: seller.shopName,
        message: "Seller account verified. Sign in to complete your business details.",
      });
    }

    const company = await prisma.deliveryCompany.findFirst({
      where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
      select: { id: true },
    });
    if (!company) return jsonError("Account not found", [], 404);
    await prisma.deliveryCompany.update({
      where: { id: company.id },
      data: { verifiedAt: new Date(), verificationStatus: "approved" },
    });
    return jsonSuccess({ verified: true, role, identifier: normalized });
  } catch (error) {
    console.error("[otp/verify]", error);
    return jsonError("Verification failed", [], 500);
  }
}
