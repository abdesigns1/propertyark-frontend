"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { VendorProfileSidebar } from "@/features/admin/components/vendor-profile-sidebar";
import { VendorOverviewPanel } from "@/features/admin/components/vendor-overview-panel";
import { UserProfileSidebar } from "@/features/admin/components/user-profile-sidebar";
import { UserOverviewPanel } from "@/features/admin/components/user-overview-panel";
import {
  useAdminUser,
  useAdminVendorProperties,
} from "@/features/admin/hooks/use-admin-dashboard";
import {
  getVerificationLabel,
  isUserSuspended,
} from "@/features/admin/lib/user-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { adminService, type AdminUser } from "@/services/admin.service";
import { getApiErrorMessage } from "@/services/api-error";
import { useAuthStore } from "@/store/auth.store";

export function AdminUserDetail({ userId, backHref = "/admin/users" }: { userId: string; backHref?: string }) {
  const isAdmin = useAuthStore((state) => state.role === "admin");
  const userQuery = useAdminUser(userId);
  const user = userQuery.data;
  const vendorPropertiesQuery = useAdminVendorProperties(
    userId,
    user?.role.toUpperCase() === "VENDOR",
  );

  return (
    <AdminWorkspace>
      <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8">
        {userQuery.isLoading ? (
          <VendorDetailSkeleton />
        ) : !user ? (
          <MissingProfile backHref={backHref} />
        ) : user.role.toUpperCase() !== "VENDOR" ? (
          <UserProfile user={user} canPerformAdminActions={isAdmin} backHref={backHref} />
        ) : (
          <>
            <header>
              <Button variant="ghost" asChild className="mb-4 px-0">
                <Link href={backHref}>
                  <ArrowLeft data-icon="inline-start" />
                  Back to Users
                </Link>
              </Button>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {user.fullName}
                  </h1>
                  <Badge
                    variant={
                      isUserSuspended(user)
                        ? "destructive"
                        : user.isVerified
                          ? "secondary"
                          : "outline"
                    }
                  >
                    <ShieldCheck data-icon="inline-start" />
                    {getVerificationLabel(user)}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <EditUserDialog user={user} />
                  <Button onClick={() => window.print()}>
                    Generate Report
                  </Button>
                </div>
              </div>
            </header>

            <div className="mt-7 grid items-start gap-6 lg:grid-cols-[376px_minmax(0,1fr)]">
              <VendorProfileSidebar
                user={user}
                properties={vendorPropertiesQuery.data ?? []}
                propertiesLoading={vendorPropertiesQuery.isLoading}
                canPerformAdminActions={isAdmin}
              />
              <VendorOverviewPanel
                user={user}
                properties={vendorPropertiesQuery.data ?? []}
                propertiesLoading={vendorPropertiesQuery.isLoading}
              />
            </div>
          </>
        )}
      </main>
    </AdminWorkspace>
  );
}

function UserProfile({
  user,
  canPerformAdminActions,
  backHref,
}: {
  user: AdminUser;
  canPerformAdminActions: boolean;
  backHref: string;
}) {
  return (
    <>
      <ProfileHeader user={user} backHref={backHref} />
      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[376px_minmax(0,1fr)]">
        <UserProfileSidebar
          user={user}
          canPerformAdminActions={canPerformAdminActions}
        />
        <UserOverviewPanel user={user} />
      </div>
    </>
  );
}

function ProfileHeader({ user, backHref }: { user: AdminUser; backHref: string }) {
  return (
    <header>
      <Button variant="ghost" asChild className="mb-4 px-0">
        <Link href={backHref}>
          <ArrowLeft data-icon="inline-start" />
          Back to Users
        </Link>
      </Button>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            {user.fullName}
          </h1>
          <Badge
            variant={
              isUserSuspended(user)
                ? "destructive"
                : user.isVerified
                  ? "secondary"
                  : "outline"
            }
          >
            <ShieldCheck data-icon="inline-start" />
            {getVerificationLabel(user)}
          </Badge>
        </div>
        <div className="flex gap-2">
          <EditUserDialog user={user} />
          <Button onClick={() => window.print()}>Generate Report</Button>
        </div>
      </div>
    </header>
  );
}

function EditUserDialog({ user }: { user: AdminUser }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [location, setLocation] = useState(user.location ?? "");

  function openEditor() {
    setFullName(user.fullName);
    setPhone(user.phone ?? "");
    setLocation(user.location ?? "");
    setOpen(true);
  }

  const updateUser = useMutation({
    mutationFn: () =>
      adminService.updateUser(user.id, {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        location: location.trim() || null,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "user", user.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
      ]);
      setOpen(false);
      toast.success("Account details updated.");
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, "The account could not be updated."),
      ),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => !updateUser.isPending && setOpen(nextOpen)}
    >
      <Button variant="outline" onClick={openEditor}>
        Edit Profile
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit account details</DialogTitle>
          <DialogDescription>
            Update the contact details for {user.fullName}. Roles and account
            controls remain restricted to administrators.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field data-invalid={!fullName.trim()}>
            <FieldLabel htmlFor="admin-user-full-name">Full name</FieldLabel>
            <Input
              id="admin-user-full-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              aria-invalid={!fullName.trim()}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="admin-user-phone">Phone number</FieldLabel>
            <Input
              id="admin-user-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="admin-user-location">Location</FieldLabel>
            <Input
              id="admin-user-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={updateUser.isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={() => updateUser.mutate()}
            disabled={updateUser.isPending || !fullName.trim()}
          >
            {updateUser.isPending && <Spinner data-icon="inline-start" />}
            {updateUser.isPending ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VendorDetailSkeleton() {
  return (
    <div className="flex flex-col gap-7">
      <Skeleton className="h-12 w-72" />
      <div className="grid gap-6 lg:grid-cols-[376px_minmax(0,1fr)]">
        <Skeleton className="h-[1064px]" />
        <Skeleton className="h-[1050px]" />
      </div>
    </div>
  );
}

function MissingProfile({ backHref }: { backHref: string }) {
  return (
    <Empty className="min-h-[520px] border">
      <EmptyHeader>
        <EmptyTitle>User not found</EmptyTitle>
        <EmptyDescription>
          This account is no longer present in the administrator dataset.
        </EmptyDescription>
      </EmptyHeader>
      <Button asChild>
        <Link href={backHref}>
          <ArrowLeft data-icon="inline-start" />
          Back to users
        </Link>
      </Button>
    </Empty>
  );
}
