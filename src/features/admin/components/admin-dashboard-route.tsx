"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { AdminDashboardHome } from "@/features/admin/components/admin-dashboard-home";
import { StaffDashboardHome } from "@/features/admin/components/staff-dashboard-home";
import { useAuthSessionReady } from "@/hooks/use-auth-session-ready";
import { useAuthStore } from "@/store/auth.store";

export function AdminDashboardRoute() {
  const ready = useAuthSessionReady();
  const role = useAuthStore((state) => state.role);

  if (!ready) {
    return (
      <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-5 px-6 py-10">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-80 w-full" />
      </main>
    );
  }

  return role === "staff" ? <StaffDashboardHome /> : <AdminDashboardHome />;
}
