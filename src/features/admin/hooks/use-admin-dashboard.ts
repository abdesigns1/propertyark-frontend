import { useQuery } from "@tanstack/react-query";
import { adminService } from "@/services/admin.service";
import { propertyService } from "@/services/property.service";
import { inspectionService } from "@/services/inspection.service";
import { shortletBookingService } from "@/services/shortlet-booking.service";
import type {
  AdminManagedProperty,
  AdminUser,
  KycProcessingPeriod,
} from "@/services/admin.service";

export interface AdminGrowthHistory {
  users: AdminUser[];
  properties: AdminManagedProperty[];
}

export function useAdminDashboard() {
  const total = useAdminUserTotal();
  const dashboard = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: adminService.getDashboard,
    staleTime: 5 * 60_000,
    refetchInterval: 2 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  return {
    ...dashboard,
    data: dashboard.data
      ? {
          ...dashboard.data,
          dashboardStats: {
            ...dashboard.data.dashboardStats,
            // Never fall back to the overview's differently scoped count.
            totalUsers: total.data,
          },
        }
      : undefined,
  };
}

export function useAdminUserTotal() {
  return useQuery({
    queryKey: ["admin", "users", "total"],
    queryFn: adminService.getUserTotal,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    refetchIntervalInBackground: false,
    retry: 1,
  });
}

export function useAdminGrowthHistory(enabled = true) {
  return useQuery<AdminGrowthHistory>({
    queryKey: ["admin", "dashboard", "growth-history"],
    queryFn: async () => {
      // The API reliably paginates historical records at 100 items. Larger
      // limits can be silently capped and return only the newest records,
      // which makes earlier months disappear from the growth chart.
      const pageSize = 100;
      const [firstUsers, firstProperties] = await Promise.all([
        adminService.getUsers(1, pageSize),
        adminService.getPropertyManagement({
          page: 1,
          limit: pageSize,
          status: "ALL",
        }),
      ]);

      const [userPages, propertyPages] = await Promise.all([
        Promise.all(
          Array.from(
            { length: Math.max(0, firstUsers.pagination.pages - 1) },
            (_, index) => adminService.getUsers(index + 2, pageSize),
          ),
        ),
        Promise.all(
          Array.from(
            { length: Math.max(0, firstProperties.pagination.pages - 1) },
            (_, index) =>
              adminService.getPropertyManagement({
                page: index + 2,
                limit: pageSize,
                status: "ALL",
              }),
          ),
        ),
      ]);

      return {
        users: [firstUsers, ...userPages].flatMap((page) => page.users),
        properties: [firstProperties, ...propertyPages].flatMap(
          (page) => page.properties,
        ),
      };
    },
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}

export function useAdminUsers(page: number, limit = 4, enabled = true) {
  return useQuery({
    queryKey: ["admin", "users", page, limit],
    queryFn: () => adminService.getUsers(page, limit),
    enabled,
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
}

export function useAdminUser(userId: string) {
  return useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: () => adminService.getUserById(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
}

export function useAdminUserStats() {
  const total = useAdminUserTotal();
  const stats = useQuery({
    queryKey: ["admin", "users", "stats"],
    queryFn: adminService.getUserStats,
    staleTime: 60_000,
  });
  return {
    ...stats,
    isLoading: stats.isLoading || total.isLoading,
    data: stats.data
      ? { ...stats.data, total: total.data ?? stats.data.total }
      : total.data !== undefined
        ? { total: total.data }
        : undefined,
  };
}

export function useAdminKycRequests(
  page: number,
  status = "ALL",
  role = "ALL",
  enabled = true,
) {
  return useQuery({
    queryKey: ["admin", "kyc", "requests", page, status, role],
    queryFn: () => adminService.getKycRequests(page, 20, { status, role }),
    enabled,
    placeholderData: (previous) => previous,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useAdminKycStats(enabled = true) {
  return useQuery({
    queryKey: ["admin", "kyc", "stats"],
    queryFn: adminService.getKycStats,
    enabled,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useAdminKycProcessingTime(
  period: KycProcessingPeriod,
) {
  return useQuery({
    queryKey: ["admin", "kyc", "processing-time", period],
    queryFn: () => adminService.getKycProcessingTime(period),
    enabled: period !== "ALL",
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useAdminPendingKycRequests(limit = 3, enabled = true) {
  return useQuery({
    queryKey: ["admin", "kyc", "pending-preview", limit],
    queryFn: () => adminService.getPendingKycRequests(limit),
    enabled,
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useAdminKycRequest(requestId: string) {
  return useQuery({
    queryKey: ["admin", "kyc", "request", requestId],
    queryFn: () => adminService.getKycRequestById(requestId),
    enabled: Boolean(requestId),
    staleTime: 60_000,
  });
}

export function useAdminVendorProperties(vendorId: string, enabled = true) {
  return useQuery({
    queryKey: ["admin", "vendor", vendorId, "properties"],
    queryFn: async () => {
      const response = await propertyService.getAvailable({
        page: 1,
        limit: 1000,
      });
      return response.properties.filter(
        (property) => property.vendorId === vendorId,
      );
    },
    enabled: enabled && Boolean(vendorId),
    staleTime: 2 * 60_000,
  });
}

export function useAdminUserInspections({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  return useQuery({
    queryKey: ["admin", "user", userId, "inspections"],
    queryFn: () => inspectionService.getInspectionsForUser({ userId, email }),
    enabled: Boolean(userId && email),
    staleTime: 60_000,
  });
}

export function useAdminVendorInspections({
  vendorId,
  email,
  propertyIds,
}: {
  vendorId: string;
  email: string;
  propertyIds: string[];
}) {
  return useQuery({
    queryKey: ["admin", "vendor", vendorId, "inspections", propertyIds],
    queryFn: () =>
      inspectionService.getInspectionsForVendor({
        vendorId,
        email,
        propertyIds,
      }),
    enabled: Boolean(vendorId && email),
    staleTime: 60_000,
  });
}

export function useAdminProperties(page: number, status: string, limit = 10) {
  return useQuery({
    queryKey: ["admin", "properties", page, status, limit],
    queryFn: () =>
      adminService.getPropertyManagementByLatestUpdate({ page, limit, status }),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useAdminFeaturedProperties() {
  return useQuery({
    queryKey: ["admin", "properties", "featured"],
    queryFn: propertyService.getFeaturedApiItems,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useAdminProperty(propertyId: string) {
  return useQuery({
    queryKey: ["admin", "property", propertyId],
    queryFn: async () => {
      const [property, assets] = await Promise.all([
        propertyService.getById(propertyId),
        propertyService.getAssets(propertyId),
      ]);
      return {
        ...property,
        // The single-property response can retain stale embedded media after
        // an edit. Prefer the canonical media collection whenever available.
        media: assets.media.length ? assets.media : property.media,
        documents: assets.documents.length
          ? assets.documents
          : property.documents,
      };
    },
    enabled: Boolean(propertyId),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useAdminInspections(page: number, limit = 10) {
  return useQuery({
    queryKey: ["admin", "inspections", page, limit],
    queryFn: () => inspectionService.getAdminInspections({ page, limit }),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
}

export function useAdminInspection(inspectionId: string) {
  return useQuery({
    queryKey: ["admin", "inspection", inspectionId],
    queryFn: () => inspectionService.getAdminInspection(inspectionId),
    enabled: Boolean(inspectionId),
    staleTime: 60_000,
  });
}

export function useAdminShortletBookings(page: number, limit = 10) {
  return useQuery({
    queryKey: ["admin", "shortlet-bookings", page, limit],
    queryFn: () => shortletBookingService.getAdminBookings({ page, limit }),
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
}

export function useAdminShortletBooking(bookingId: string) {
  return useQuery({
    queryKey: ["admin", "shortlet-booking", bookingId],
    queryFn: () => shortletBookingService.getAdminBooking(bookingId),
    enabled: Boolean(bookingId),
    staleTime: 60_000,
  });
}
