import type { Metadata } from "next";
import { AdminDashboardRoute } from "@/features/admin/components/admin-dashboard-route";

export const metadata: Metadata = { title: "Admin Dashboard | PropertyArk" };

export default function AdminDashboardPage() {
  return <AdminDashboardRoute />;
}
