"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getVendorKycLabel,
  matchesVerificationFilter,
  matchesUserStatFilter,
} from "@/features/admin/lib/user-display";
import type { UserStatFilter } from "@/features/admin/lib/user-display";
import { ChevronDown, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { AdminCreateStaffDialog } from "@/features/admin/components/admin-create-staff-dialog";
import { AdminUsersTable } from "@/features/admin/components/admin-users-table";
import { AdminUserStatsCards } from "@/features/admin/components/admin-user-stats";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import {
  useAdminUsers,
  useAdminUserStats,
} from "@/features/admin/hooks/use-admin-dashboard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { useAuthStore } from "@/store/auth.store";
import { getUsersListQuery } from "@/features/admin/lib/users-navigation";

const userFilters = [
  { value: "all", label: "All Users" },
  { value: "user", label: "Users" },
  { value: "vendor", label: "Vendors" },
  { value: "staff", label: "Staff" },
  { value: "admin", label: "Admins" },
] as const;

const verificationFilters = [
  { value: "all", label: "All email/account statuses" },
  { value: "verified", label: "Email verified" },
  { value: "pending", label: "Email not verified" },
  { value: "suspended", label: "Suspended accounts" },
] as const;

const userExportOptions = [
  { value: "all", label: "All Users", fileName: "all-users" },
  { value: "user", label: "Users Only", fileName: "users" },
  { value: "vendor", label: "Vendors Only", fileName: "vendors" },
  { value: "staff", label: "Staff Only", fileName: "staff" },
] as const;

type UserExportScope = (typeof userExportOptions)[number]["value"];
const statLabels: Record<Exclude<UserStatFilter, "all">, string> = {
  total: "Total Users",
  verified: "Email Verified",
  pending: "Email Not Verified",
  suspended: "Suspended Users",
  active: "Active users",
};

export function AdminUsersPage({
  initialRole = "all",
  initialVerification = "all",
  initialPage = 1,
  initialSearch = "",
  initialKyc = "all",
  initialStat = "all",
}: {
  initialRole?: string;
  initialVerification?: string;
  initialPage?: number;
  initialSearch?: string;
  initialKyc?: string;
  initialStat?: string;
}) {
  const isAdmin = useAuthStore((state) => state.role === "admin");
  const [page, setPage] = useState(initialPage);
  const [filter, setFilter] = useState(() =>
    userFilters.some((item) => item.value === initialRole)
      ? initialRole
      : "all",
  );
  const [verificationFilter, setVerificationFilter] = useState(() =>
    verificationFilters.some((item) => item.value === initialVerification)
      ? initialVerification
      : "all",
  );
  const [search, setSearch] = useState(initialSearch);
  const [kycFilter, setKycFilter] = useState(initialKyc);
  const [statFilter, setStatFilter] = useState<UserStatFilter>(
    initialStat in statLabels ? (initialStat as UserStatFilter) : "all",
  );
  const [isExporting, setIsExporting] = useState(false);
  const isFiltering =
    Boolean(search.trim()) ||
    filter !== "all" ||
    verificationFilter !== "all" ||
    kycFilter !== "all" ||
    statFilter !== "all";
  const usersQuery = useAdminUsers(isFiltering ? 1 : page, 10, !isFiltering);
  const filteredUsersQuery = useQuery({
    queryKey: ["admin", "users", "filter-source"],
    queryFn: adminService.getAllUsersWithSuspension,
    enabled: isFiltering,
    staleTime: 60_000,
  });
  const statsQuery = useAdminUserStats();
  const usersLoading = isFiltering
    ? filteredUsersQuery.isLoading
    : usersQuery.isLoading;
  const usersLoadError = isFiltering
    ? filteredUsersQuery.isError
    : usersQuery.isError;
  const users = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const sourceUsers = isFiltering
      ? (filteredUsersQuery.data?.users ?? [])
      : (usersQuery.data?.users ?? []);
    const listedUsers =
      statFilter === "all"
        ? sourceUsers
        : [...new Map(sourceUsers.map((user) => [user.id, user])).values()];
    return listedUsers.filter((user) => {
      const matchesRole =
        filter === "all" || user.role.toLowerCase() === filter;
      const matchesVerification = matchesVerificationFilter(
        user,
        verificationFilter,
      );
      const matchesSearch =
        !normalizedSearch ||
        `${user.id} ${user.fullName} ${user.email} ${user.phone ?? ""} ${user.role}`
          .toLowerCase()
          .includes(normalizedSearch);
      const matchesKyc =
        kycFilter === "all" ||
        (user.role.trim().toUpperCase() === "VENDOR" &&
          getVendorKycLabel(user) === kycFilter);
      return (
        matchesRole &&
        matchesVerification &&
        matchesSearch &&
        matchesKyc &&
        matchesUserStatFilter(user, statFilter)
      );
    });
  }, [
    filter,
    search,
    usersQuery.data?.users,
    verificationFilter,
    kycFilter,
    isFiltering,
    filteredUsersQuery.data?.users,
    statFilter,
  ]);

  async function exportCsv(scope: UserExportScope) {
    setIsExporting(true);

    try {
      const allUsers = await adminService.getAllUsers();
      const exportOption = userExportOptions.find(
        (option) => option.value === scope,
      );
      const usersToExport =
        scope === "all"
          ? allUsers
          : allUsers.filter((user) => user.role.toLowerCase() === scope);
      const header = ["Name", "Email", "Phone Number"];
      const rows = usersToExport.map((user) => [
        user.fullName,
        user.email,
        user.phone ?? "",
      ]);

      const safeCsvValue = (value: unknown) => {
        const text = String(value ?? "");
        const protectedText = /^[=+\-@]/.test(text) ? `'${text}` : text;
        return `"${protectedText.replaceAll('"', '""')}"`;
      };

      const csv = [header, ...rows]
        .map((row) => row.map(safeCsvValue).join(","))
        .join("\n");
      const url = URL.createObjectURL(
        new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `propertyark-${exportOption?.fileName ?? scope}-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);

      toast.success(
        `${usersToExport.length} ${exportOption?.label.toLowerCase() ?? "accounts"} exported successfully.`,
      );
    } catch {
      toast.error("Users could not be exported. Please try again.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <AdminWorkspace>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              User Management
            </h1>
            <p className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-2 rounded-full bg-success" />
              Manage your Platform Total Users
            </p>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" disabled={isExporting}>
                    {isExporting ? (
                      <Spinner data-icon="inline-start" />
                    ) : (
                      <Download data-icon="inline-start" />
                    )}
                    {isExporting ? "Exporting..." : "Export Users"}
                    {!isExporting && <ChevronDown data-icon="inline-end" />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>Choose export group</DropdownMenuLabel>
                  <DropdownMenuGroup>
                    {userExportOptions.map((option) => (
                      <DropdownMenuItem
                        key={option.value}
                        onSelect={() => void exportCsv(option.value)}
                      >
                        <Download />
                        {option.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <AdminCreateStaffDialog />
            </div>
          )}
        </section>

        <section className="mt-8">
          <AdminUserStatsCards
            stats={statsQuery.data}
            isLoading={statsQuery.isLoading}
            selected={statFilter}
            onSelect={(selected) => {
              setStatFilter(selected);
              setFilter("all");
              setVerificationFilter("all");
              setKycFilter("all");
              setSearch("");
              setPage(1);
              document
                .getElementById("users-list")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </section>

        <section className="mt-8 flex min-w-0 flex-col gap-4 border-b">
          <Tabs
            value={filter}
            onValueChange={(value) => {
              setFilter(value);
              setStatFilter("all");
              if (value !== "all" && value !== "vendor") setKycFilter("all");
              setPage(1);
            }}
          >
            <TabsList variant="line" className="h-auto gap-2 overflow-x-auto">
              {userFilters.map((item) => (
                <TabsTrigger
                  key={item.value}
                  value={item.value}
                  className={cn(
                    "relative rounded-none px-5 py-4 text-base after:hidden",
                    filter === item.value && "font-semibold text-primary",
                  )}
                >
                  <span>{item.label}</span>
                  {filter === item.value && (
                    <span className="absolute inset-x-2 bottom-0 h-0.5 bg-primary" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="mb-4 grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-[200px_220px_minmax(0,1fr)_auto]">
            <Select
              value={verificationFilter}
              onValueChange={(value) => {
                setVerificationFilter(value);
                setStatFilter("all");
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Filter users by email verification or suspension"
              >
                <SelectValue placeholder="All email/account statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {verificationFilters.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select
              value={kycFilter}
              onValueChange={(value) => {
                setKycFilter(value);
                setStatFilter("all");
                if (value !== "all") setFilter("vendor");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full" aria-label="Vendor KYC status">
                <SelectValue placeholder="All vendor KYC statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">All vendor KYC statuses</SelectItem>
                  <SelectItem value="Verified">KYC Verified</SelectItem>
                  <SelectItem value="KYC Pending">KYC Pending</SelectItem>
                  <SelectItem value="KYC Rejected">KYC Rejected</SelectItem>
                  <SelectItem value="KYC Not Verified">
                    KYC Not Verified
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setStatFilter("all");
                  setPage(1);
                }}
                placeholder="Search by user ID, name, email or phone..."
                className="pl-10"
              />
            </div>
            <Button
              variant="outline"
              disabled={!isFiltering}
              onClick={() => {
                setFilter("all");
                setVerificationFilter("all");
                setKycFilter("all");
                setSearch("");
                setStatFilter("all");
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          </div>
        </section>

        <section id="users-list" className="mt-6 scroll-mt-24">
          {statFilter !== "all" && (
            <p className="mb-4 text-sm font-medium text-muted-foreground">
              Showing {statLabels[statFilter]}
            </p>
          )}
          {(isFiltering
            ? filteredUsersQuery.data?.suspensionAvailable
            : usersQuery.data?.suspensionAvailable) === false && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
            >
              Suspension information is temporarily unavailable. User accounts
              are still shown, but their suspension status and counts cannot be
              confirmed.
            </p>
          )}
          {usersLoadError && (
            <div role="alert" className="rounded-lg border p-4 text-sm">
              Users could not be loaded. Please try again.
              <Button
                variant="outline"
                className="ml-3"
                onClick={() =>
                  void (isFiltering
                    ? filteredUsersQuery.refetch()
                    : usersQuery.refetch())
                }
              >
                Retry
              </Button>
            </div>
          )}
          {usersLoading ? (
            <Skeleton className="h-[560px] w-full" />
          ) : !usersLoadError ? (
            <AdminUsersTable
              returnQuery={getUsersListQuery({
                page,
                role: filter,
                verification: verificationFilter,
                kyc: kycFilter,
                search,
                stat: statFilter,
              })}
              users={
                isFiltering ? users.slice((page - 1) * 10, page * 10) : users
              }
              page={
                isFiltering ? page : (usersQuery.data?.pagination.page ?? page)
              }
              pages={
                isFiltering
                  ? Math.max(1, Math.ceil(users.length / 10))
                  : (usersQuery.data?.pagination.pages ?? 1)
              }
              total={
                isFiltering
                  ? users.length
                  : (usersQuery.data?.pagination.total ?? 0)
              }
              pageSize={10}
              onPageChange={setPage}
            />
          ) : null}
        </section>
      </main>
    </AdminWorkspace>
  );
}
