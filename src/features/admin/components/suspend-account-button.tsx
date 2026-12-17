"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ban, LoaderCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AdminActionDialog } from "@/features/admin/components/admin-action-dialog";
import { isUserSuspended } from "@/features/admin/lib/user-display";
import { getApiErrorMessage } from "@/services/api-error";
import {
  adminService,
  type AdminUser,
  type AdminUserStats,
  type AdminUsersPageData,
} from "@/services/admin.service";

function withSuspension(
  user: AdminUser,
  isSuspended: boolean,
  reason?: string,
): AdminUser {
  return {
    ...user,
    isSuspended,
    suspensionReason: isSuspended ? reason?.trim() || null : null,
    status: isSuspended
      ? "SUSPENDED"
      : user.status?.trim().toUpperCase() === "SUSPENDED"
        ? null
        : user.status,
  };
}

export function SuspendAccountButton({ user }: { user: AdminUser }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const suspended = isUserSuspended(user);
  const nextSuspended = !suspended;
  const action = nextSuspended ? "Suspend" : "Restore";
  const actionInProgress = nextSuspended ? "Suspending" : "Restoring";
  const Icon = nextSuspended ? Ban : RotateCcw;
  const accountType = user.role.toUpperCase() === "VENDOR" ? "vendor" : "user";

  const updateSuspension = useMutation({
    mutationFn: () =>
      adminService.setUserSuspended(user.id, nextSuspended, reason),
    onSuccess: () => {
      queryClient.setQueryData<AdminUser | null>(
        ["admin", "user", user.id],
        (current) => current && withSuspension(current, nextSuspended, reason),
      );
      queryClient.setQueryData<
        Awaited<ReturnType<typeof adminService.getAllUsersWithSuspension>>
      >(["admin", "users", "filter-source"], (current) =>
        current && Array.isArray(current.users)
          ? {
              ...current,
              users: current.users.map((item) =>
                item.id === user.id
                  ? withSuspension(item, nextSuspended, reason)
                  : item,
              ),
            }
          : current,
      );
      queryClient.setQueriesData<AdminUsersPageData>(
        {
          queryKey: ["admin", "users"],
          predicate: ({ queryKey }) =>
            queryKey.length === 4 && typeof queryKey[2] === "number",
        },
        (current) =>
          current && {
            ...current,
            users: current.users.map((item) =>
              item.id === user.id
                ? withSuspension(item, nextSuspended, reason)
                : item,
            ),
          },
      );
      const change = Number(nextSuspended) - Number(suspended);
      queryClient.setQueryData<AdminUserStats>(
        ["admin", "users", "stats"],
        (current) =>
          current && {
            ...current,
            suspended:
              current.suspended === undefined
                ? undefined
                : current.suspended + change,
            active:
              current.active === undefined
                ? undefined
                : current.active - (user.isVerified ? change : 0),
          },
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "user", user.id],
      });
      setOpen(false);
      setReason("");
      toast.success(
        `${accountType === "vendor" ? "Vendor" : "User"} account ${nextSuspended ? "suspended" : "restored"}.`,
      );
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(
          error,
          `The ${accountType} account could not be ${nextSuspended ? "suspended" : "restored"}.`,
        ),
      ),
  });

  return (
    <>
      <Button
        variant="outline"
        className="h-14 justify-start"
        onClick={() => setOpen(true)}
      >
        <Icon data-icon="inline-start" />
        {action} {accountType === "vendor" ? "Vendor" : "User"} Account
      </Button>
      <AdminActionDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!updateSuspension.isPending) setOpen(nextOpen);
        }}
        icon={Icon}
        tone={nextSuspended ? "warning" : "success"}
        title={`${action} ${accountType} account?`}
        description={
          nextSuspended ? (
            <>
              Suspend <strong>{user.fullName}</strong>&apos;s account? You can
              restore it later.
            </>
          ) : (
            <>
              Restore <strong>{user.fullName}</strong>&apos;s account?
            </>
          )
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={updateSuspension.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={
                updateSuspension.isPending || (nextSuspended && !reason.trim())
              }
              onClick={() => updateSuspension.mutate()}
            >
              {updateSuspension.isPending ? (
                <LoaderCircle
                  data-icon="inline-start"
                  className="animate-spin"
                />
              ) : (
                <Icon data-icon="inline-start" />
              )}
              {updateSuspension.isPending
                ? `${actionInProgress}...`
                : `${action} Account`}
            </Button>
          </>
        }
      >
        {nextSuspended && (
          <div className="space-y-2">
            <label htmlFor="suspension-reason" className="text-sm font-medium">
              Reason for suspension
            </label>
            <Textarea
              id="suspension-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Enter the reason for suspending this account"
              rows={3}
              maxLength={1000}
              disabled={updateSuspension.isPending}
            />
          </div>
        )}
      </AdminActionDialog>
    </>
  );
}
