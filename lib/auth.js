import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isEmailVerificationRequired } from "@/lib/email-verification";
import { getAuthSecret } from "@/lib/auth-secret";
import { isProductionAccount, verifyProductionAccount, ensureProductionUsers } from "@/lib/production-users";

function normalizeEmail(email) {
  return String(email || "").toLowerCase().trim();
}

function normalizePhone(value) {
  if (!value?.trim()) return null;
  let p = value.trim().replace(/[^\d+]/g, "");
  if (!p) return null;
  if (!p.startsWith("+")) {
    if (p.startsWith("231")) p = `+${p}`;
    else if (p.startsWith("0")) p = `+231${p.slice(1)}`;
    else p = `+${p}`;
  }
  const digits = p.replace(/\D/g, "");
  return digits.length >= 9 ? `+${digits}` : null;
}

/** Accept an email or a phone number as the login identifier. */
function normalizeIdentifier(value) {
  const raw = String(value || "").trim();
  if (!raw) return { raw: "", email: "", phone: null };
  if (raw.includes("@")) return { raw: raw.toLowerCase(), email: raw.toLowerCase(), phone: null };
  const phone = normalizePhone(raw);
  return { raw, email: raw.toLowerCase(), phone };
}

async function loadProductionUser(email, role, findFn) {
  let record = await findFn(email);
  if (!record && isProductionAccount(email)) {
    await ensureProductionUsers();
    record = await findFn(email);
  }
  if (record && isProductionAccount(email)) {
    await verifyProductionAccount(email, role);
    record = await findFn(email);
  }
  return record;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: getAuthSecret(),
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      id: "admin-login",
      name: "Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = normalizeEmail(credentials?.email);
        const password = credentials?.password;
        if (!email || !password) return null;
        const admin = await loadProductionUser(email, "admin", (e) =>
          prisma.admin.findUnique({
            where: { email: e },
            select: { id: true, name: true, email: true, password: true, isActive: true },
          })
        );
        if (!admin?.isActive) return null;
        const ok = await bcrypt.compare(String(password), admin.password);
        if (!ok) return null;
        return { id: admin.id, email: admin.email, name: admin.name, role: "admin" };
      },
    }),
    Credentials({
      id: "seller-login",
      name: "Seller",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const identifier = normalizeIdentifier(credentials?.email);
        const password = credentials?.password;
        if (!identifier.raw || !password) return null;
        const seller = await loadProductionUser(identifier.email, "seller", (e) =>
          prisma.seller.findFirst({
            where: { OR: [{ email: e }, ...(identifier.phone ? [{ phone: identifier.phone }] : [])] },
            select: {
              id: true,
              name: true,
              email: true,
              password: true,
              isActive: true,
              verificationStatus: true,
              accountVerifiedAt: true,
              verifiedAt: true,
            },
          })
        );
        if (!seller?.isActive) return null;
        // Sellers may sign in while onboarding/awaiting approval, but the
        // product-upload area stays locked until an admin approves the shop.
        if (!seller.accountVerifiedAt && !seller.verifiedAt) return null;
        const ok = await bcrypt.compare(String(password), seller.password);
        if (!ok) return null;
        return {
          id: seller.id,
          email: seller.email,
          name: seller.name,
          role: "seller",
          verificationStatus: seller.verificationStatus,
        };
      },
    }),
    Credentials({
      id: "customer-login",
      name: "Customer",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const identifier = normalizeIdentifier(credentials?.email);
        const password = credentials?.password;
        if (!identifier.raw || !password) return null;
        const customer = await loadProductionUser(identifier.email, "customer", (e) =>
          prisma.customer.findFirst({
            where: { OR: [{ email: e }, ...(identifier.phone ? [{ phone: identifier.phone }] : [])] },
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              password: true,
              isActive: true,
              avatar: true,
              emailVerifiedAt: true,
            },
          })
        );
        if (!customer?.isActive || !customer.password) return null;
        const verificationRequired =
          isEmailVerificationRequired() && !isProductionAccount(customer.email);
        if (verificationRequired && !customer.emailVerifiedAt) return null;
        const ok = await bcrypt.compare(String(password), customer.password);
        if (!ok) return null;
        return {
          id: customer.id,
          email: customer.email,
          name: customer.name,
          image: customer.avatar || undefined,
          role: "customer",
        };
      },
    }),
    Credentials({
      id: "delivery-login",
      name: "Delivery",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = normalizeEmail(credentials?.email);
        const password = credentials?.password;
        if (!email || !password) return null;
        const company = await prisma.deliveryCompany.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            password: true,
            isActive: true,
            verificationStatus: true,
          },
        });
        if (!company?.isActive || company.verificationStatus !== "approved") return null;
        const ok = await bcrypt.compare(String(password), company.password);
        if (!ok) return null;
        return { id: company.id, email: company.email, name: company.name, role: "delivery" };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image ?? token.picture;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.email = token.email ?? session.user.email;
        session.user.name = token.name ?? session.user.name;
        session.user.image = token.picture ?? session.user.image;
      }
      return session;
    },
  },
});
