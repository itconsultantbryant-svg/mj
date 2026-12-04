import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { issueOtp, normalizeIdentifier, identifierKind } from "@/lib/otp";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    name: z.string().min(2).max(120),
    identifier: z.string().max(160).optional(),
    email: z.string().max(160).optional(),
    phone: z.string().max(60).optional(),
    password: z.string().min(6).max(200),
  })
  .refine((data) => Boolean(data.identifier || data.email || data.phone), {
    message: "Enter an email address or phone number",
  });

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);
    }

    const rawIdentifier =
      parsed.data.identifier || parsed.data.email || parsed.data.phone || "";
    const identifier = normalizeIdentifier(rawIdentifier);
    if (!identifier) {
      return jsonError("Enter a valid email address or phone number", [], 422);
    }

    const kind = identifierKind(identifier);
    const email = kind === "email" ? identifier : `${identifier.replace(/\D/g, "")}@phone.marketjunction.local`;
    const phone = kind === "phone" ? identifier : parsed.data.phone?.trim() || null;

    const existing = await prisma.customer.findFirst({
      where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] },
      select: { id: true },
    });
    if (existing) {
      return jsonError(
        kind === "email" ? "Email already registered" : "Phone number already registered",
        [],
        409,
      );
    }

    const hash = await bcrypt.hash(parsed.data.password, 12);
    const customer = await prisma.customer.create({
      data: { name: parsed.data.name.trim(), email, phone, password: hash },
      select: { id: true, email: true, name: true, phone: true },
    });

    const otp = await issueOtp({
      identifier,
      role: "customer",
      name: customer.name,
    });

    return jsonSuccess(
      {
        registered: true,
        otpRequired: true,
        identifier: otp.identifier,
        identifierKind: otp.kind,
        delivery: otp.delivery,
        sent: otp.sent,
        expiresInSeconds: otp.expiresInSeconds,
        ...(otp.devCode ? { devCode: otp.devCode } : {}),
        message: otp.sent
          ? `We sent a 6-digit code to your ${otp.kind === "email" ? "email" : "phone"}.`
          : "Your account was created. Enter the verification code sent to you, or contact support if it does not arrive.",
      },
      {},
      201,
    );
  } catch (e) {
    console.error(e);
    return jsonError("Server error", [], 500);
  }
}
