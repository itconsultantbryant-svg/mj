import { redirect } from "next/navigation";

export const metadata = { title: "Admin sign in" };

export default async function AdminLoginPage({ searchParams }) {
  const callbackUrl = searchParams?.callbackUrl;
  const query = new URLSearchParams({ role: "admin" });
  if (callbackUrl) query.set("callbackUrl", callbackUrl);
  redirect(`/login?${query.toString()}`);
}

export function AdminLoginForm() {
  return null;
}
