import { signIn, getSession } from "next-auth/react";

const PORTAL_HOME = {
  admin: "/admin/dashboard",
  seller: "/seller/dashboard",
  delivery: "/delivery/dashboard",
  customer: "/dashboard",
};

/**
 * Resolve where a signed-in user should land:
 * 1. An explicit same-portal callbackUrl (e.g. /checkout, /admin/orders)
 * 2. Otherwise their portal home based on the session role
 *
 * @param {{ roleParam?: string; requestedCallback?: string }} [opts]
 * @returns {Promise<string>}
 */
export async function resolvePostLoginTarget({ roleParam = "", requestedCallback = "" } = {}) {
  const session = await getSession().catch(() => null);
  const role = session?.user?.role;
  const home = role ? PORTAL_HOME[role] : null;

  const cb = requestedCallback && requestedCallback.startsWith("/") && !requestedCallback.startsWith("//")
    ? requestedCallback
    : "";

  if (cb) {
    // Portal deep links must stay in-portal; customer intents must not
    // send staff to the storefront.
    if (role === "admin" && !cb.startsWith("/admin/")) return home || "/admin/dashboard";
    if (role === "seller" && (cb.startsWith("/admin/") || cb.startsWith("/delivery/") || cb.startsWith("/dashboard"))) {
      return home || "/seller/dashboard";
    }
    if (role === "delivery" && !cb.startsWith("/delivery/")) return home || "/delivery/dashboard";
    if (role === "customer" && (cb.startsWith("/admin/") || cb.startsWith("/seller/") || cb.startsWith("/delivery/"))) {
      return home || "/dashboard";
    }
    return cb;
  }

  if (home) return home;

  const paramHome = PORTAL_HOME[roleParam];
  return paramHome && paramHome !== "/" ? paramHome : "/";
}

/**
 * Sign in with credentials and perform a full page navigation to the
 * role-correct destination so the session cookie is applied first.
 *
 * @param {string} providerId
 * @param {{ email: string; password: string; roleParam?: string; requestedCallback?: string; callbackUrl?: string }} options
 */
export async function credentialSignIn(providerId, { email, password, roleParam = "", requestedCallback = "", callbackUrl = "" }) {
  const res = await signIn(providerId, {
    email,
    password,
    redirect: false,
    callbackUrl: callbackUrl || requestedCallback || "/",
  });

  if (res?.error) {
    return { ok: false, error: res.error };
  }

  if (res?.ok) {
    const target = await resolvePostLoginTarget({ roleParam, requestedCallback: requestedCallback || callbackUrl });
    window.location.assign(target);
    return { ok: true, target };
  }

  return { ok: false, error: "Sign in failed" };
}
