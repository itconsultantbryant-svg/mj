import { redirect } from "next/navigation";

export const metadata = { title: "Delivery sign in" };

export default function DeliveryLoginPage({ searchParams }) {
  const query = new URLSearchParams({ role: "delivery" });
  if (searchParams?.callbackUrl) query.set("callbackUrl", searchParams.callbackUrl);
  redirect(`/login?${query.toString()}`);
}
