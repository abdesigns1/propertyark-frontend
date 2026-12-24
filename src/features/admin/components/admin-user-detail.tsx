"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ban, Copy, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { VendorProfileSidebar } from "@/features/admin/components/vendor-profile-sidebar";
import { VendorOverviewPanel } from "@/features/admin/components/vendor-overview-panel";
import { UserProfileSidebar } from "@/features/admin/components/user-profile-sidebar";
import { UserOverviewPanel } from "@/features/admin/components/user-overview-panel";
import { ChangeUserRoleButton } from "@/features/admin/components/change-user-role-button";
import { AdminUserPrintReport } from "@/features/admin/components/admin-user-print-report";
import {
  useAdminUser,
  useAdminVendorProperties,
} from "@/features/admin/hooks/use-admin-dashboard";
import {
  getVerificationLabel,
  getUserInitials,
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

export function AdminUserDetail({
  userId,
  backHref = "/admin/users",
}: {
  userId: string;
  backHref?: string;
}) {
  const isAdmin = useAuthStore((state) => state.role === "admin");
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const userQuery = useAdminUser(userId);
  const user = userQuery.data;
  const vendorPropertiesQuery = useAdminVendorProperties(
    userId,
    user?.role.toUpperCase() === "VENDOR",
  );

  function printReport() {
    setGeneratedAt(
      new Intl.DateTimeFormat("en-NG", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Lagos",
      }).format(new Date()),
    );
    const previousTitle = document.title;
    document.title = `${user?.fullName ?? "User"} - Account Report | PropertyArk`;
    window.addEventListener(
      "afterprint",
      () => {
        document.title = previousTitle;
      },
      { once: true },
    );
    requestAnimationFrame(() => window.print());
  }

  return (
    <AdminWorkspace>
      <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">
        <div className="print:hidden">
          {userQuery.isLoading ? (
            <VendorDetailSkeleton />
          ) : userQuery.isError ? (
            <ProfileLoadError
              backHref={backHref}
              onRetry={() => userQuery.refetch()}
            />
          ) : !user ? (
            <MissingProfile backHref={backHref} />
          ) : user.role.toUpperCase() !== "VENDOR" ? (
            <UserProfile
              user={user}
              canPerformAdminActions={isAdmin}
              backHref={backHref}
              onPrint={printReport}
            />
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
                  <div className="flex flex-wrap gap-2">
                    <EditUserDialog user={user} />
                    {isAdmin && <ChangeUserRoleButton user={user} />}
                    <Button
                      onClick={printReport}
                      disabled={vendorPropertiesQuery.isLoading}
                    >
                      Generate Report
                    </Button>
                  </div>
                </div>
              </header>

              <SuspensionNotice user={user} />
              <EmailVerificationNotice user={user} canCopyLink={isAdmin} />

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
        </div>
        {user && !userQuery.isError && (
          <div className="hidden print:block">
            <AdminUserPrintReport
              user={user}
              properties={vendorPropertiesQuery.data ?? []}
              propertiesUnavailable={vendorPropertiesQuery.isError}
              generatedAt={generatedAt}
            />
          </div>
        )}
      </main>
    </AdminWorkspace>
  );
}

function UserProfile({
  user,
  canPerformAdminActions,
  backHref,
  onPrint,
}: {
  user: AdminUser;
  canPerformAdminActions: boolean;
  backHref: string;
  onPrint: () => void;
}) {
  return (
    <>
      <ProfileHeader
        user={user}
        backHref={backHref}
        canPerformAdminActions={canPerformAdminActions}
        onPrint={onPrint}
      />
      <SuspensionNotice user={user} />
      <EmailVerificationNotice
        user={user}
        canCopyLink={canPerformAdminActions}
      />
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

function SuspensionNotice({ user }: { user: AdminUser }) {
  if (!isUserSuspended(user)) return null;

  return (
    <section
      aria-label="Account suspension reason"
      className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
    >
      <div className="flex items-center gap-2 font-semibold text-destructive">
        <Ban className="size-5" aria-hidden="true" />
        Account suspended
      </div>
      <p className="mt-2 text-sm font-medium">Reason for suspension</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
        {user.suspensionReason?.trim() || "Suspension reason is not available."}
      </p>
    </section>
  );
}

function EmailVerificationNotice({
  user,
  canCopyLink,
}: {
  user: AdminUser;
  canCopyLink: boolean;
}) {
  async function copyVerificationLink() {
    const url = new URL("/verify", window.location.origin);
    url.searchParams.set("email", user.email);
    try {
      await navigator.clipboard.writeText(url.toString());
      toast.success("Verification link copied.");
    } catch {
      toast.error("Could not copy the verification link. Please try again.");
    }
  }

  return (
    <section
      aria-label="Email verification status"
      className="mt-6 rounded-xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <Mail
              className={
                user.isVerified ? "size-5 text-success" : "size-5 text-warning"
              }
              aria-hidden="true"
            />
            Email {user.isVerified ? "verified" : "not verified"}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        </div>
        {!user.isVerified && canCopyLink && (
          <Button variant="outline" onClick={() => void copyVerificationLink()}>
            <Copy data-icon="inline-start" />
            Copy verification link
          </Button>
        )}
      </div>
      {!user.isVerified && (
        <p className="mt-3 text-sm text-muted-foreground">
          This account cannot sign in until the email is verified. Share the
          link so the account holder can request a new OTP on the verification
          page.
        </p>
      )}
    </section>
  );
}

function ProfileHeader({
  user,
  backHref,
  canPerformAdminActions,
  onPrint,
}: {
  user: AdminUser;
  backHref: string;
  canPerformAdminActions: boolean;
  onPrint: () => void;
}) {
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
        <div className="flex flex-wrap gap-2">
          <EditUserDialog user={user} />
          {canPerformAdminActions && user.role.toUpperCase() === "USER" && (
            <ChangeUserRoleButton user={user} />
          )}
          <Button onClick={onPrint}>Generate Report</Button>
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
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <DialogHeader className="gap-2 pt-6 pr-14 pb-5 pl-5 sm:pl-6">
          <DialogTitle className="text-xl">Edit account details</DialogTitle>
          <DialogDescription>
            Update this account’s name and contact information.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 items-center gap-3 border-y bg-muted/30 px-5 py-4 sm:px-6">
          <Avatar className="size-12">
            <AvatarImage src={user.avatar ?? undefined} alt="" />
            <AvatarFallback className="bg-primary/10 font-medium text-primary">
              {getUserInitials(user.fullName)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          </div>
          <Badge variant="outline" className="shrink-0 capitalize">
            {user.role.toLowerCase()}
          </Badge>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!updateUser.isPending && fullName.trim()) updateUser.mutate();
          }}
        >
          <FieldGroup className="px-5 py-6 sm:grid sm:grid-cols-2 sm:px-6">
            <Field className="sm:col-span-2" data-invalid={!fullName.trim()}>
              <FieldLabel htmlFor="admin-user-full-name">Full name</FieldLabel>
              <Input
                id="admin-user-full-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                aria-invalid={!fullName.trim()}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="admin-user-phone">Phone number</FieldLabel>
              <Input
                id="admin-user-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                placeholder="Add phone number"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="admin-user-location">Location</FieldLabel>
              <Input
                id="admin-user-location"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Add location"
              />
            </Field>
          </FieldGroup>
          <DialogFooter className="mx-0 mb-0 px-5 py-4 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={updateUser.isPending}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateUser.isPending || !fullName.trim()}
              className="w-full sm:w-auto"
            >
              {updateUser.isPending && <Spinner data-icon="inline-start" />}
              {updateUser.isPending ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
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
          This account was not found in the administrator user list.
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

function ProfileLoadError({
  backHref,
  onRetry,
}: {
  backHref: string;
  onRetry: () => void;
}) {
  return (
    <Empty className="min-h-[520px] border">
      <EmptyHeader>
        <EmptyTitle>Unable to load user</EmptyTitle>
        <EmptyDescription>
          The account details could not be loaded. Please try again.
        </EmptyDescription>
      </EmptyHeader>
      <div className="flex gap-2">
        <Button onClick={onRetry}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href={backHref}>Back to users</Link>
        </Button>
      </div>
    </Empty>
  );
}
