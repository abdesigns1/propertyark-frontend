"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AdminActionDialog } from "@/features/admin/components/admin-action-dialog";
import { adminService, type AdminUser } from "@/services/admin.service";
import { getApiErrorMessage } from "@/services/api-error";

export function ChangeUserRoleButton({ user }: { user: AdminUser }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const nextRole = user.role.toUpperCase() === "VENDOR" ? "USER" : "VENDOR";
  const nextLabel = nextRole === "VENDOR" ? "Vendor" : "User";

  const changeRole = useMutation({
    mutationFn: async () => {
      const updatedUser = await adminService.updateUserRole(user.id, nextRole);
      if (updatedUser?.role?.toUpperCase() !== nextRole) {
        throw new Error("The account role was not confirmed by the server.");
      }
      return updatedUser;
    },
    onSuccess: async (updatedUser) => {
      queryClient.setQueryData<AdminUser | null>(
        ["admin", "user", user.id],
        (current) => ({ ...current, ...updatedUser }),
      );
      setOpen(false);
      toast.success(`${user.fullName} is now a ${nextLabel.toLowerCase()}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "kyc"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "credit-points", "vendors"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "vendor", user.id],
        }),
      ]);
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, "The account role could not be changed."),
      ),
  });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <ArrowLeftRight data-icon="inline-start" />
        Change to {nextLabel}
      </Button>
      <AdminActionDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!changeRole.isPending) setOpen(nextOpen);
        }}
        icon={ArrowLeftRight}
        tone="warning"
        title={`Change role to ${nextLabel}?`}
        description={
          nextRole === "USER" ? (
            <>
              <strong>{user.fullName}</strong> will lose vendor access. Their
              existing properties will remain assigned to the account.
            </>
          ) : (
            <>
              <strong>{user.fullName}</strong> will gain vendor access. Vendor
              KYC verification is handled separately.
            </>
          )
        }
        footer={
          <>
            <Button
              variant="outline"
              disabled={changeRole.isPending}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={changeRole.isPending}
              onClick={() => changeRole.mutate()}
            >
              {changeRole.isPending && (
                <LoaderCircle
                  data-icon="inline-start"
                  className="animate-spin"
                />
              )}
              {changeRole.isPending ? "Changing..." : `Change to ${nextLabel}`}
            </Button>
          </>
        }
      />
    </>
  );
}
