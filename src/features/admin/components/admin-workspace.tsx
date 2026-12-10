"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminDashboardHeader } from "@/features/admin/components/admin-dashboard-header";
import { AdminSidebar } from "@/features/admin/components/admin-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth.store";
import { useSidebarCollapse } from "@/hooks/use-sidebar-collapse";
import { useAuthSessionReady } from "@/hooks/use-auth-session-ready";
import { cn } from "@/lib/utils";
import {
  canAccessAdminPath,
  getAdminLandingPath,
} from "@/features/admin/lib/admin-access";

export function AdminWorkspace({
  children,
  contained = false,
}: {
  children: React.ReactNode;
  contained?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const ready = useAuthSessionReady();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const role = useAuthStore((state) => state.role);
  const hasAdminAccess =
    isAuthenticated &&
    Boolean(accessToken) &&
    (role === "admin" || role === "staff");
  const hasPageAccess = hasAdminAccess && canAccessAdminPath(role, pathname);
  const [collapsed, setCollapsed] = useSidebarCollapse(
    "propertyark-admin-sidebar-collapsed",
  );

  useEffect(() => {
    if (!ready) return;
    if (!hasAdminAccess) {
      router.replace("/admin/login");
      return;
    }
    if (!hasPageAccess) router.replace(getAdminLandingPath(role));
  }, [hasAdminAccess, hasPageAccess, ready, role, router]);

  if (!ready || !hasPageAccess) {
    return (
      <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-5 px-6 py-10">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-96 w-full" />
      </main>
    );
  }

  return (
    <div
      className={cn(
        "min-h-screen bg-background transition-[padding] duration-200 print:min-h-0 print:!pl-0",
        contained &&
          "xl:flex xl:h-dvh xl:min-h-0 xl:flex-col xl:overflow-hidden",
        collapsed ? "lg:pl-20" : "lg:pl-64",
      )}
    >
      <div
        className={cn(
          "fixed inset-y-0 left-0 hidden h-dvh overflow-hidden transition-[width] duration-200 lg:block print:!hidden",
          collapsed ? "w-20" : "w-64",
        )}
      >
        <AdminSidebar collapsed={collapsed} onCollapsedChange={setCollapsed} />
      </div>
      <AdminDashboardHeader />
      {children}
    </div>
  );
}
