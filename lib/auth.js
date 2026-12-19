import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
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
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      issuer: "https://accounts.google.com",
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: { prompt: "select_account" },
      },
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
        };
      },
    }),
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
    Credentials({
      id: "credentials",
      name: "Sign in",
      credentials: {
        email: { label: "Email or phone", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const identifier = normalizeIdentifier(credentials?.email);
        const password = credentials?.password;
        if (!identifier.raw || !password) return null;
        const pw = String(password);

        // Admin (email only)
        if (identifier.email) {
          const admin = await loadProductionUser(identifier.email, "admin", (e) =>
            prisma.admin.findUnique({
              where: { email: e },
              select: { id: true, name: true, email: true, password: true, isActive: true },
            })
          );
          if (admin?.isActive && admin.password) {
            if (await bcrypt.compare(pw, admin.password)) {
              return { id: admin.id, email: admin.email, name: admin.name, role: "admin" };
            }
            return null;
          }
        }

        // Seller (email or phone)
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
        if (seller?.isActive && seller.password) {
          if (!(seller.accountVerifiedAt || seller.verifiedAt)) return null;
          if (await bcrypt.compare(pw, seller.password)) {
            return {
              id: seller.id,
              email: seller.email,
              name: seller.name,
              role: "seller",
              verificationStatus: seller.verificationStatus,
            };
          }
          return null;
        }

        // Customer (email or phone)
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
        if (customer?.isActive && customer.password) {
          const verificationRequired =
            isEmailVerificationRequired() && !isProductionAccount(customer.email);
          if (!verificationRequired || customer.emailVerifiedAt) {
            if (await bcrypt.compare(pw, customer.password)) {
              return {
                id: customer.id,
                email: customer.email,
                name: customer.name,
                image: customer.avatar || undefined,
                role: "customer",
              };
            }
          }
          return null;
        }

        // Delivery (email only)
        if (identifier.email) {
          const company = await prisma.deliveryCompany.findUnique({
            where: { email: identifier.email },
            select: {
              id: true,
              name: true,
              email: true,
              password: true,
              isActive: true,
              verificationStatus: true,
            },
          });
          if (company?.isActive && company.verificationStatus === "approved" && company.password) {
            if (await bcrypt.compare(pw, company.password)) {
              return { id: company.id, email: company.email, name: company.name, role: "delivery" };
            }
          }
        }

        return null;
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google") return true;
      const email = String(user.email || "").toLowerCase().trim();
      if (!email) return false;

      // Existing seller with this email keeps the seller portal.
      const seller = await prisma.seller.findUnique({
        where: { email },
        select: { id: true, name: true, isActive: true, accountVerifiedAt: true, verifiedAt: true },
      });
      if (seller) {
        if (!seller.isActive || !(seller.accountVerifiedAt || seller.verifiedAt)) return false;
        user.id = seller.id;
        // @ts-expect-error role is attached for the jwt callback
        user.role = "seller";
        return true;
      }

      // Existing customer: link Google (Google already verified the email).
      const customer = await prisma.customer.findUnique({
        where: { email },
        select: { id: true, name: true, isActive: true, avatar: true },
      });
      if (customer) {
        if (!customer.isActive) return false;
        await prisma.customer.update({
          where: { id: customer.id },
          data: { emailVerifiedAt: new Date(), avatar: customer.avatar || user.image || null },
        });
        user.id = customer.id;
        // @ts-expect-error role is attached for the jwt callback
        user.role = "customer";
        return true;
      }

      // New Google user: create a customer account (verified via Google).
      const created = await prisma.customer.create({
        data: {
          name: user.name || email.split("@")[0],
          email,
          password: null,
          avatar: user.image || null,
          isActive: true,
          emailVerifiedAt: new Date(),
        },
        select: { id: true },
      });
      user.id = created.id;
      // @ts-expect-error role is attached for the jwt callback
      user.role = "customer";
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google" && user) {
        // @ts-expect-error role is attached in the signIn callback
        const role = user.role || (token.role === "seller" ? "seller" : token.role === "delivery" || token.role === "admin" ? token.role : "customer");
        token.id = user.id;
        token.role = role;
        token.email = user.email;
        token.name = user.name;
        // @ts-expect-error Google profile image
        token.picture = user.image ?? token.picture;
      } else if (user) {
        token.id = user.id;
        token.role = user.role;
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image ?? token.picture;
      }
      return token;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      try {
        const parsed = new URL(url);
        if (parsed.origin === baseUrl) return url;
      } catch {
        /* fall through */
      }
      return baseUrl;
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
