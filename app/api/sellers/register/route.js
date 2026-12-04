import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { slugify } from "@/lib/slug";
import { issueOtp, normalizeIdentifier, identifierKind } from "@/lib/otp";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(120),
  identifier: z.string().max(160).optional(),
  email: z.string().max(160).optional(),
  phone: z.string().max(60).optional(),
  password: z.string().min(6).max(200),
  shopName: z.string().min(2).max(200),
  shopCountry: z.string().max(100).optional().nullable(),
  shopCity: z.string().max(100).optional().nullable(),
  shopCounty: z.string().max(100).optional().nullable(),
  businessCategory: z.string().max(120).optional().nullable(),
  businessLicense: z.string().max(500).optional().nullable(),
  shopLogo: z.string().max(2000).optional().nullable(),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

    const rawIdentifier =
      parsed.data.identifier || parsed.data.email || parsed.data.phone || "";
    const identifier = normalizeIdentifier(rawIdentifier);
    if (!identifier) {
      return jsonError("Enter a valid email address or phone number", [], 422);
    }

    const kind = identifierKind(identifier);
    const email = kind === "email" ? identifier : `${identifier.replace(/\D/g, "")}@phone.marketjunction.local`;
    const phone = kind === "phone" ? identifier : parsed.data.phone?.trim() || null;

    const existing = await prisma.seller.findFirst({
      where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
      select: { id: true },
    });
    if (existing) {
      return jsonError(
        kind === "email" ? "An account with that email already exists" : "An account with that phone number already exists",
        [],
        409,
      );
    }

    let slug = slugify(parsed.data.shopName);
    if (!slug) slug = `shop-${Date.now()}`;
    const slugExisting = await prisma.seller.findUnique({ where: { shopSlug: slug } });
    if (slugExisting) slug = `${slug}-${Math.floor(Math.random() * 9000) + 1000}`;

    const hash = await bcrypt.hash(parsed.data.password, 10);

    const seller = await prisma.seller.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        password: hash,
        phone,
        shopName: parsed.data.shopName.trim(),
        shopSlug: slug,
        shopCountry: parsed.data.shopCountry?.trim() || "Liberia",
        shopCity: parsed.data.shopCity?.trim() || null,
        shopCounty: parsed.data.shopCounty?.trim() || null,
        shopLogo: parsed.data.shopLogo?.trim() || null,
        businessCategory: parsed.data.businessCategory?.trim() || null,
        businessLicense: parsed.data.businessLicense?.trim() || null,
        isActive: true,
        isShopActive: false,
        verificationStatus: "pending",
        accountVerifiedAt: null,
      },
      select: { id: true, email: true, shopName: true, shopSlug: true, verificationStatus: true },
    });

    const otp = await issueOtp({ identifier, role: "seller", name: parsed.data.name.trim() });

    return jsonSuccess(
      {
        ...seller,
        otpRequired: true,
        identifier: otp.identifier,
        identifierKind: otp.kind,
        delivery: otp.delivery,
        sent: otp.sent,
        expiresInSeconds: otp.expiresInSeconds,
        ...(otp.devCode ? { devCode: otp.devCode } : {}),
        message: otp.sent
          ? `We sent a 6-digit code to your ${otp.kind === "email" ? "email" : "phone"}.`
          : "Your seller account was created. Enter the verification code to continue.",
      },
      {},
      201,
    );
  } catch (e) {
    console.error("[seller-register]", e);
    return jsonError("Server error", [], 500);
  }
}
