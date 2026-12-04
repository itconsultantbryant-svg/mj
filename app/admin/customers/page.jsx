import { AdminCustomersManager } from "@/components/admin/admin-customers-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "Customers" };

export default function AdminCustomersPage() {
  return <AdminCustomersManager />;
}
