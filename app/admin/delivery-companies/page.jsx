import { AdminDeliveryManager } from "@/components/admin/admin-delivery-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delivery companies" };

export default function AdminDeliveryCompaniesPage() {
  return <AdminDeliveryManager />;
}
