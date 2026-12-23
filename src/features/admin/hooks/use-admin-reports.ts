import { useQuery } from "@tanstack/react-query";
import {
  adminReportsService,
  type ReportDateFilter,
} from "@/services/admin-reports.service";

export function useAdminReportsAnalytics() {
  return useQuery({
    queryKey: ["admin", "reports", "analytics"],
    queryFn: adminReportsService.getAnalytics,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useAdminInquiryConversion(filter: ReportDateFilter) {
  return useQuery({
    queryKey: [
      "admin",
      "reports",
      "inquiry-conversion",
      filter.period,
      filter.startDate,
      filter.endDate,
    ],
    queryFn: () => adminReportsService.getInquiryConversion(filter),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}
