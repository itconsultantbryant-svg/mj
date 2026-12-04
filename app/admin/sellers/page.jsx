import { AdminSellersManager } from "@/components/admin/admin-sellers-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sellers" };

export default function AdminSellersPage() {
  return <AdminSellersManager />;
}
