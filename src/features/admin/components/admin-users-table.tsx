"use client";

import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AdminRoleBadge } from "@/features/admin/components/admin-role-badge";
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatAdminDate,
  formatAdminLastActive,
  getUserInitials,
  getVendorKycLabel,
  isUserSuspended,
} from "@/features/admin/lib/user-display";
import type { AdminUser } from "@/services/admin.service";
import { cn } from "@/lib/utils";

interface AdminUsersTableProps {
  users: AdminUser[];
  page: number;
  pages: number;
  total: number;
  pageSize?: number;
  returnQuery?: string;
  onPageChange: (page: number) => void;
}

export function AdminUsersTable({
  users,
  page,
  pages,
  total,
  pageSize = 10,
  returnQuery = "",
  onPageChange,
}: AdminUsersTableProps) {
  const router = useRouter();
  const firstEntry = users.length ? (page - 1) * pageSize + 1 : 0;
  const lastEntry = Math.min((page - 1) * pageSize + users.length, total);

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <Table>
        <TableHeader className="bg-primary/5">
          <TableRow>
            <TableHead className="pl-6">User</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Vendor KYC</TableHead>
            <TableHead>Email verification</TableHead>
            <TableHead>Join date</TableHead>
            <TableHead
              title="Time of the user's last completed logout"
              aria-label="Last active: last completed logout"
            >
              Last active
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-6 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const suspended = isUserSuspended(user);
            const isVendor = user.role.toUpperCase() === "VENDOR";
            const kyc = isVendor ? getVendorKycLabel(user) : null;
            const actionLabel = isVendor ? "View Vendor" : "View User";
            return (
              <TableRow key={user.id} className="h-[76px]">
                <TableCell className="pl-6">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-10">
                      <AvatarImage src={user.avatar ?? undefined} alt="" />
                      <AvatarFallback className="bg-primary/10 text-xs text-primary">
                        {getUserInitials(user.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{user.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <AdminRoleBadge role={user.role} />
                </TableCell>
                <TableCell>
                  {kyc ? (
                    <span
                      className={cn(
                        "text-sm font-medium",
                        kyc === "KYC Rejected"
                          ? "text-destructive"
                          : kyc === "Verified"
                            ? "text-success"
                            : "text-warning",
                      )}
                    >
                      ● {kyc}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <span
                    className={cn(
                      "text-sm font-medium",
                      user.isVerified ? "text-success" : "text-warning",
                    )}
                  >
                    ● {user.isVerified ? "Verified" : "Not verified"}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatAdminDate(user.createdAt)}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatAdminLastActive(user.lastLogin)}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={cn(
                        "size-2 rounded-full bg-success",
                        suspended
                          ? "bg-destructive"
                          : !user.isVerified && "bg-muted-foreground/40",
                      )}
                    />
                    {suspended
                      ? "Suspended"
                      : user.isVerified
                        ? "Active"
                        : "Pending"}
                  </span>
                </TableCell>
                <TableCell className="pr-6 text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`${actionLabel}: ${user.fullName}`}
                    onClick={() =>
                      router.push(`/admin/users/${user.id}${returnQuery}`)
                    }
                  >
                    <Eye data-icon="inline-start" />
                    {actionLabel}
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <div className="flex flex-col gap-4 border-t bg-surface/40 px-6 py-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          Showing {firstEntry}-{lastEntry} of {total.toLocaleString()} users
        </p>
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                ‹
              </Button>
            </PaginationItem>
            {Array.from(
              { length: Math.min(pages, 3) },
              (_, index) => index + 1,
            ).map((number) => (
              <PaginationItem key={number}>
                <Button
                  variant={number === page ? "default" : "ghost"}
                  size="icon-sm"
                  onClick={() => onPageChange(number)}
                >
                  {number}
                </Button>
              </PaginationItem>
            ))}
            {pages > 3 && (
              <span className="px-2">… {pages.toLocaleString()}</span>
            )}
            <PaginationItem>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={page >= pages}
                onClick={() => onPageChange(page + 1)}
              >
                ›
              </Button>
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </div>
  );
}
