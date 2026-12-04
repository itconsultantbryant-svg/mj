import { redirect } from "next/navigation";

export const metadata = { title: "Seller sign in" };

export default function SellerLoginPage({ searchParams }) {
  const query = new URLSearchParams({ role: "seller" });
  if (searchParams?.callbackUrl) query.set("callbackUrl", searchParams.callbackUrl);
  if (searchParams?.pending) query.set("pending", searchParams.pending);
  redirect(`/login?${query.toString()}`);
}
