import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { requireSessionRoles } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-log";
import { slugify } from "@/lib/slug";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  password: z.string().min(8).max(200).optional(),
  phone: z.string().max(60).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  county: z.string().max(100).optional().nullable(),
  standardFee: z.coerce.number().min(0).max(10000).default(5),
  expressFee: z.coerce.number().min(0).max(10000).default(10),
  autoApprove: z.boolean().default(true),
});

function generatePassword() {
  return `MJ-${crypto.randomBytes(6).toString("base64url")}`;
}

export async function GET() {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const companies = await prisma.deliveryCompany.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      city: true,
      county: true,
      standardFee: true,
      expressFee: true,
      verificationStatus: true,
      isActive: true,
      createdAt: true,
      _count: { select: { coverage: true, riders: true } },
    },
  });
  return jsonSuccess({ companies });
}

export async function POST(request) {
  const gate = await requireSessionRoles(["admin"]);
  if (!gate.ok) return gate.response;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return jsonError("Validation failed", parsed.error.flatten().fieldErrors, 422);

  const email = parsed.data.email.toLowerCase().trim();
  const existing = await prisma.deliveryCompany.findUnique({ where: { email }, select: { id: true } });
  if (existing) return jsonError("A delivery company with that email already exists", [], 409);

  let slug = slugify(parsed.data.name) || `delivery-${Date.now()}`;
  const slugTaken = await prisma.deliveryCompany.findUnique({ where: { slug }, select: { id: true } });
  if (slugTaken) slug = `${slug}-${Math.floor(Math.random() * 9000) + 1000}`;

  const password = parsed.data.password?.trim() || generatePassword();
  const hash = await bcrypt.hash(password, 10);

  const company = await prisma.deliveryCompany.create({
    data: {
      name: parsed.data.name.trim(),
      slug,
      email,
      password: hash,
      phone: parsed.data.phone?.trim() || null,
      address: parsed.data.address?.trim() || null,
      city: parsed.data.city?.trim() || null,
      county: parsed.data.county?.trim() || null,
      standardFee: parsed.data.standardFee,
      expressFee: parsed.data.expressFee,
      verificationStatus: parsed.data.autoApprove ? "approved" : "pending",
      verifiedAt: parsed.data.autoApprove ? new Date() : null,
      isActive: true,
    },
    select: { id: true, name: true, email: true, slug: true, verificationStatus: true },
  });

  await logActivity({
    adminId: gate.session.user.id,
    action: "delivery_company_create",
    subject: company.name,
    meta: { companyId: company.id },
  });

  return jsonSuccess(
    {
      company,
      login: { email: company.email, password },
      message: parsed.data.autoApprove
        ? "Delivery company created and approved. Share the login details securely."
        : "Delivery company created. Approve it before the partner can sign in.",
    },
    {},
    201,
  );
}
