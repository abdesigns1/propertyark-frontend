"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Headphones,
  Plus,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminStatCard } from "@/features/admin/components/admin-stat-card";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import {
  useAdminKycStats,
  useAdminPendingKycRequests,
} from "@/features/admin/hooks/use-admin-dashboard";
import { useAdminNotificationIndicators } from "@/features/admin/hooks/use-admin-notification-indicators";
import { adminDisplayIdentity } from "@/features/admin/lib/admin-identity";
import {
  adminPropertyQueueActivityTime,
  adminService,
  type AdminManagedProperty,
  type AdminKycRequest,
} from "@/services/admin.service";
import { useAuthStore } from "@/store/auth.store";

const STAFF_DASHBOARD_STALE_TIME = 60_000;

function formatDate(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function QueueCard({
  title,
  description,
  href,
  actionLabel,
  loading,
  emptyMessage,
  children,
}: {
  title: string;
  description: string;
  href: string;
  actionLabel: string;
  loading: boolean;
  emptyMessage: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link href={href}>
              {actionLabel}
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-2">
        {loading ? (
          Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))
        ) : children ? (
          children
        ) : (
          <div className="flex min-h-44 items-center justify-center rounded-lg border border-dashed px-6 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PendingPropertyItem({ property }: { property: AdminManagedProperty }) {
  return (
    <Link
      href={`/admin/properties/${property.id}`}
      prefetch={false}
      className="flex items-center justify-between gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50"
    >
      <div className="min-w-0">
        <p className="truncate font-medium">{property.name}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {property.vendor?.fullName || "Vendor not available"} ·{" "}
          {formatDate(adminPropertyQueueActivityTime(property))}
        </p>
      </div>
      <Badge variant="secondary">Pending</Badge>
    </Link>
  );
}

function PendingKycItem({ request }: { request: AdminKycRequest }) {
  return (
    <Link
      href={`/admin/kyc/${request.id}`}
      className="flex items-center justify-between gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50"
    >
      <div className="min-w-0">
        <p className="truncate font-medium">{request.fullName}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground">
          {request.email} · {formatDate(request.submittedAt)}
        </p>
      </div>
      <Badge variant="outline">Review</Badge>
    </Link>
  );
}

export function StaffDashboardHome() {
  const role = useAuthStore((state) => state.role);
  const user = useAuthStore((state) => state.user);
  const identity = adminDisplayIdentity(user, role);
  const kycStats = useAdminKycStats();
  const pendingKyc = useAdminPendingKycRequests(4);
  const indicators = useAdminNotificationIndicators();
  const pendingProperties = useQuery({
    queryKey: ["staff", "dashboard", "pending-properties"],
    queryFn: () =>
      adminService.getPropertyManagement({
        page: 1,
        limit: 4,
        status: "PENDING",
      }),
    staleTime: STAFF_DASHBOARD_STALE_TIME,
    refetchOnWindowFocus: true,
  });
  const userCount = useQuery({
    queryKey: ["staff", "dashboard", "user-count"],
    queryFn: () => adminService.getUsers(1, 1),
    staleTime: STAFF_DASHBOARD_STALE_TIME,
    refetchOnWindowFocus: false,
  });

  const propertyCount =
    pendingProperties.data?.stats.pendingReviews ??
    pendingProperties.data?.pagination.total ??
    indicators.propertyPending;

  return (
    <AdminWorkspace>
      <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-7">
        <section aria-labelledby="staff-dashboard-heading">
          <Card className="border-primary/15 bg-linear-to-br from-card via-card to-primary/10">
            <CardHeader className="gap-3">
              <Badge variant="secondary">
                <ShieldCheck aria-hidden="true" />
                Staff workspace
              </Badge>
              <CardTitle>
                <h1
                  id="staff-dashboard-heading"
                  className="text-2xl font-semibold tracking-tight sm:text-3xl"
                >
                  Welcome back, {identity.name}
                </h1>
              </CardTitle>
              <CardDescription className="max-w-2xl text-sm sm:text-base">
                Review new listings, verify vendor identities, assist users, and
                keep support requests moving.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/admin/properties">
                  <Building2 data-icon="inline-start" />
                  Review properties
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/admin/properties/new">
                  <Plus data-icon="inline-start" />
                  Add property for vendor
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/admin/support">
                  <Headphones data-icon="inline-start" />
                  Open support queue
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>

        <section
          aria-label="Staff operational summary"
          className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <AdminStatCard
            label="Pending property reviews"
            value={propertyCount}
            note="Listings awaiting moderation"
            icon={Building2}
            tone="warning"
            loading={pendingProperties.isPending}
          />
          <AdminStatCard
            label="Pending KYC reviews"
            value={kycStats.data?.pending ?? 0}
            note="Vendor identities awaiting review"
            icon={BadgeCheck}
            tone="primary"
            loading={kycStats.isPending}
          />
          <AdminStatCard
            label="Users and vendors"
            value={userCount.data?.pagination.total ?? 0}
            note="Accounts available to staff"
            icon={Users}
            tone="success"
            loading={userCount.isPending}
          />
          <AdminStatCard
            label="Support attention"
            value={indicators.supportUnread}
            note="Pending requests and unread messages"
            icon={Headphones}
            tone="secondary"
          />
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-2">
          <QueueCard
            title="Property review queue"
            description="Newest listings awaiting a moderation decision."
            href="/admin/properties"
            actionLabel="View properties"
            loading={pendingProperties.isPending}
            emptyMessage="There are no properties awaiting review."
          >
            {pendingProperties.data?.properties.length
              ? pendingProperties.data.properties.map((property) => (
                  <PendingPropertyItem key={property.id} property={property} />
                ))
              : null}
          </QueueCard>

          <QueueCard
            title="Identity verification queue"
            description="Recent vendor identity submissions requiring review."
            href="/admin/kyc"
            actionLabel="View KYC requests"
            loading={pendingKyc.isPending}
            emptyMessage="There are no vendor identities awaiting review."
          >
            {pendingKyc.data?.length
              ? pendingKyc.data.map((request) => (
                  <PendingKycItem key={request.id} request={request} />
                ))
              : null}
          </QueueCard>
        </section>

        <section className="mt-5" aria-labelledby="staff-actions-heading">
          <Card>
            <CardHeader className="border-b">
              <CardTitle id="staff-actions-heading">Quick actions</CardTitle>
              <CardDescription>
                Go directly to the operational areas available to staff.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Manage users",
                  description: "View and update user or vendor profiles.",
                  href: "/admin/users",
                  icon: UserRound,
                },
                {
                  label: "Review properties",
                  description: "Approve, reject, or request listing changes.",
                  href: "/admin/properties",
                  icon: Building2,
                },
                {
                  label: "Verify KYC",
                  description: "Review vendor identity submissions.",
                  href: "/admin/kyc",
                  icon: BadgeCheck,
                },
                {
                  label: "Support chat",
                  description: "Accept and resolve customer requests.",
                  href: "/admin/support",
                  icon: Headphones,
                },
              ].map(({ label, description, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group rounded-lg border p-4 transition-colors hover:border-primary/30 hover:bg-primary/5"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="mt-3 block font-medium">{label}</span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                    {description}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </section>
      </main>
    </AdminWorkspace>
  );
}
