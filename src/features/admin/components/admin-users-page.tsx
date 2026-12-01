"use client";

import { useMemo, useState } from "react";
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

const userFilters = [
  { value: "all", label: "All Users" },
  { value: "user", label: "Users" },
  { value: "vendor", label: "Vendors" },
  { value: "staff", label: "Staff" },
  { value: "admin", label: "Admins" },
] as const;

const verificationFilters = [
  { value: "all", label: "All verification" },
  { value: "verified", label: "Verified users" },
  { value: "pending", label: "Pending users" },
] as const;

const userExportOptions = [
  { value: "all", label: "All Users", fileName: "all-users" },
  { value: "user", label: "Users Only", fileName: "users" },
  { value: "vendor", label: "Vendors Only", fileName: "vendors" },
  { value: "staff", label: "Staff Only", fileName: "staff" },
] as const;

type UserExportScope = (typeof userExportOptions)[number]["value"];

export function AdminUsersPage({
  initialRole = "all",
  initialVerification = "all",
}: {
  initialRole?: string;
  initialVerification?: string;
}) {
  const isAdmin = useAuthStore((state) => state.role === "admin");
  const [page, setPage] = useState(1);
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
  const [search, setSearch] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const isFiltering =
    Boolean(search.trim()) || filter !== "all" || verificationFilter !== "all";
  const usersQuery = useAdminUsers(
    isFiltering ? 1 : page,
    isFiltering ? 1000 : 10,
  );
  const statsQuery = useAdminUserStats();
  const users = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return (usersQuery.data?.users ?? []).filter((user) => {
      const matchesRole =
        filter === "all" || user.role.toLowerCase() === filter;
      const matchesVerification =
        verificationFilter === "all" ||
        (verificationFilter === "verified"
          ? user.isVerified
          : !user.isVerified);
      const matchesSearch =
        !normalizedSearch ||
        `${user.id} ${user.fullName} ${user.email} ${user.phone ?? ""} ${user.role}`
          .toLowerCase()
          .includes(normalizedSearch);
      return matchesRole && matchesVerification && matchesSearch;
    });
  }, [filter, search, usersQuery.data?.users, verificationFilter]);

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
          />
        </section>

        <section className="mt-8 flex flex-col gap-4 border-b sm:flex-row sm:items-end sm:justify-between">
          <Tabs
            value={filter}
            onValueChange={(value) => {
              setFilter(value);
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
          <div className="mb-3 flex w-full flex-col gap-3 sm:max-w-xl sm:flex-row">
            <Select
              value={verificationFilter}
              onValueChange={(value) => {
                setVerificationFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger
                className="w-full sm:w-48"
                aria-label="Filter users by verification status"
              >
                <SelectValue placeholder="All verification" />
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
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by user ID, name, email or phone..."
                className="pl-10"
              />
            </div>
          </div>
        </section>

        <section className="mt-6">
          {usersQuery.isLoading ? (
            <Skeleton className="h-[560px] w-full" />
          ) : (
            <AdminUsersTable
              users={users}
              page={
                isFiltering ? 1 : (usersQuery.data?.pagination.page ?? page)
              }
              pages={isFiltering ? 1 : (usersQuery.data?.pagination.pages ?? 1)}
              total={
                isFiltering
                  ? users.length
                  : (usersQuery.data?.pagination.total ?? 0)
              }
              pageSize={isFiltering ? Math.max(1, users.length) : 10}
              onPageChange={setPage}
            />
          )}
        </section>
      </main>
    </AdminWorkspace>
  );
}
