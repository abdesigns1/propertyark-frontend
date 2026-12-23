"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Clock3,
  Download,
  FileBadge,
  Info,
} from "lucide-react";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { AdminKycDocumentPreview } from "@/features/admin/components/admin-kyc-document-preview";
import { AdminStatCard } from "@/features/admin/components/admin-stat-card";
import { AdminTablePagination } from "@/features/admin/components/admin-table-pagination";
import {
  useAdminKycRequests,
  useAdminKycProcessingTime,
  useAdminKycStats,
} from "@/features/admin/hooks/use-admin-dashboard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AdminKycRequest,
  AdminKycStats,
  KycProcessingPeriod,
} from "@/services/admin.service";
import { cn } from "@/lib/utils";

export function AdminKycPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [processingPeriod, setProcessingPeriod] =
    useState<KycProcessingPeriod>("ALL");
  const query = useAdminKycRequests(page, status, "VENDOR");
  const stats = useAdminKycStats();
  const processingTime = useAdminKycProcessingTime(processingPeriod);
  const requests = query.data?.requests ?? [];
  const currentPage = query.data?.pagination.page ?? page;
  const totalPages = query.data?.pagination.pages ?? 1;
  const totalRequests = query.data?.pagination.total ?? 0;
  const pageSize = query.data?.pagination.limit ?? 20;
  const firstRequest = requests.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastRequest = Math.min(
    (currentPage - 1) * pageSize + requests.length,
    totalRequests,
  );

  function exportReport() {
    const csv = [
      ["Name", "Email", "Role", "Status", "KYC activity"],
      ...requests.map((item) => [
        item.fullName,
        item.email,
        item.role,
        item.status,
        item.dateIsAccountCreation
          ? `Account joined ${item.submittedAt}`
          : item.submittedAt,
      ]),
    ]
      .map((row) =>
        row
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "propertyark-kyc-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminWorkspace>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              KYC Verification
            </h1>
            <p className="mt-1 text-muted-foreground">
              Manage and review identification documents submitted by vendors.
            </p>
          </div>
          <Button variant="outline" onClick={exportReport}>
            <Download data-icon="inline-start" />
            Export Report
          </Button>
        </header>
        <KycStats
          stats={stats.data}
          loading={stats.isLoading}
          processingPeriod={processingPeriod}
          onProcessingPeriodChange={setProcessingPeriod}
          processingHours={
            processingPeriod === "ALL"
              ? stats.data?.averageProcessingHours
              : processingTime.data?.averageHours
          }
          processingDetails={
            processingPeriod === "ALL" ? undefined : processingTime.data
          }
          processingLoading={
            processingPeriod === "ALL"
              ? stats.isLoading
              : processingTime.isLoading
          }
        />
        <Card className="mt-8 overflow-hidden py-0">
          <CardHeader className="flex flex-col gap-4 border-b p-5 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <TabsList>
                <TabsTrigger value="ALL">All Requests</TabsTrigger>
                <TabsTrigger value="PENDING">Pending</TabsTrigger>
                <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
                <TabsTrigger value="VERIFIED">Verified</TabsTrigger>
              </TabsList>
            </Tabs>
            <Badge variant="secondary">Vendor submissions only</Badge>
          </CardHeader>
          <CardContent className="p-0">
            {query.isLoading ? (
              <Skeleton className="m-6 h-96" />
            ) : (
              <KycTable requests={requests} />
            )}
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t bg-surface/40 px-4 py-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p className="w-fit rounded-lg border bg-background px-3 py-2 shadow-xs">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {firstRequest}–{lastRequest}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">
                {totalRequests.toLocaleString()}
              </span>{" "}
              requests
            </p>
            {totalPages > 1 && (
              <div className="max-w-full overflow-x-auto rounded-xl border bg-background p-1 shadow-xs [&_[data-active=true]]:border-primary [&_[data-active=true]]:bg-primary [&_[data-active=true]]:text-primary-foreground [&_[data-active=true]]:hover:bg-primary/90">
                <AdminTablePagination
                  page={currentPage}
                  totalPages={totalPages}
                  onPageChange={setPage}
                />
              </div>
            )}
          </CardFooter>
        </Card>
      </main>
    </AdminWorkspace>
  );
}

const statConfig = [
  {
    key: "pending",
    label: "Pending Verification",
    icon: FileBadge,
    tone: "destructive",
  },
  {
    key: "rejected",
    label: "Flagged / Rejected",
    icon: AlertTriangle,
    tone: "warning",
  },
  {
    key: "verified",
    label: "Verified",
    icon: BadgeCheck,
    tone: "success",
  },
  {
    key: "verifiedToday",
    label: "Verified Today",
    icon: BadgeCheck,
    tone: "primary",
  },
  {
    key: "averageProcessingHours",
    label: "Avg. Processing Time",
    icon: Clock3,
    tone: "muted",
  },
] as const;
function KycStats({
  stats,
  loading,
  processingPeriod,
  onProcessingPeriodChange,
  processingHours,
  processingDetails,
  processingLoading,
}: {
  stats?: AdminKycStats;
  loading: boolean;
  processingPeriod: KycProcessingPeriod;
  onProcessingPeriodChange: (period: KycProcessingPeriod) => void;
  processingHours?: number | null;
  processingDetails?: {
    decisionsInPeriod: number;
    measuredReviews: number;
  } | null;
  processingLoading: boolean;
}) {
  const processingTime =
    processingHours == null || !Number.isFinite(processingHours)
      ? "—"
      : processingHours < 1
        ? `${Math.max(1, Math.round(processingHours * 60))} min`
        : `${Number(processingHours.toFixed(1))} hrs`;

  return (
    <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
      {statConfig.map(({ key, label, icon, tone }) => (
        <AdminStatCard
          key={key}
          label={label}
          action={
            key === "averageProcessingHours" ? (
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="How average KYC processing time is calculated"
                  >
                    <Info className="size-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      How is processing time calculated?
                    </DialogTitle>
                    <DialogDescription>
                      We start a clock when a vendor uploads their NIN. We stop
                      it when an admin approves or rejects that NIN.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 text-sm leading-6 text-foreground">
                    <p>
                      We add the waiting times for reviews we can measure, then
                      divide by the number of those reviews. For example, if one
                      took 2 hours and another took 4 hours, the average is 3
                      hours.
                    </p>
                    <p>
                      Today, This week, and This month use the date the admin
                      made the decision. An upload from last week approved today
                      counts under Today.
                    </p>
                    <p>
                      A dash means we cannot calculate a reliable average for
                      the selected period. There may be no decisions, or the
                      activity history may be unavailable. A decision without a
                      matching NIN upload time cannot be measured.
                    </p>
                    {processingDetails && (
                      <p className="rounded-lg bg-muted p-3 font-medium">
                        For this period: {processingDetails.decisionsInPeriod}{" "}
                        decision
                        {processingDetails.decisionsInPeriod === 1
                          ? ""
                          : "s"}, {processingDetails.measuredReviews} with a
                        matching upload time.
                      </p>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            ) : undefined
          }
          value={
            key === "averageProcessingHours"
              ? processingTime
              : `${stats?.[key] ?? 0}`
          }
          note={
            key === "averageProcessingHours" ? (
              <div className="space-y-2">
                <Select
                  value={processingPeriod}
                  onValueChange={(value) =>
                    onProcessingPeriodChange(value as KycProcessingPeriod)
                  }
                >
                  <SelectTrigger
                    className="h-8 w-full text-xs text-foreground"
                    aria-label="Processing time period"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TODAY">Today</SelectItem>
                    <SelectItem value="WEEK">This week</SelectItem>
                    <SelectItem value="MONTH">This month</SelectItem>
                    <SelectItem value="ALL">All time</SelectItem>
                  </SelectContent>
                </Select>
                <p>
                  {processingDetails && !processingLoading
                    ? processingDetails.decisionsInPeriod === 0
                      ? "No decisions found for this period"
                      : processingDetails.measuredReviews === 0
                        ? `${processingDetails.decisionsInPeriod} decisions found; no matching NIN upload times`
                        : `${processingDetails.measuredReviews} of ${processingDetails.decisionsInPeriod} decisions had matching upload times`
                    : "From NIN upload to decision; filtered by decision date"}
                </p>
              </div>
            ) : (
              "Live verification overview"
            )
          }
          icon={icon}
          tone={tone}
          loading={
            key === "averageProcessingHours" ? processingLoading : loading
          }
        />
      ))}
    </section>
  );
}

function KycTable({ requests }: { requests: AdminKycRequest[] }) {
  const [preview, setPreview] = useState<AdminKycRequest | null>(null);

  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-primary/5">
            <TableRow>
              <TableHead className="pl-6">User</TableHead>
              <TableHead>User Type</TableHead>
              <TableHead>Documents</TableHead>
              <TableHead>KYC activity</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-6 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((item) => (
              <TableRow key={item.id} className="h-20">
                <TableCell className="pl-6">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={undefined} />
                      <AvatarFallback>
                        {item.fullName
                          .split(" ")
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold">{item.fullName}</p>
                      <p className="text-sm text-muted-foreground">
                        {item.email}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="capitalize">
                    {item.role.toLowerCase()}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8"
                    disabled={!item.documentUrl}
                    title={
                      item.documentUrl
                        ? "Preview identity document"
                        : "No document preview is available"
                    }
                    onClick={() => setPreview(item)}
                  >
                    <FileBadge />
                    {documentTypeLabel(item)}
                  </Button>
                </TableCell>
                <TableCell>
                  {item.dateIsAccountCreation && (
                    <span className="mr-1 text-muted-foreground">Joined</span>
                  )}
                  {new Intl.DateTimeFormat("en", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  }).format(new Date(item.submittedAt))}
                </TableCell>
                <TableCell>
                  <KycStatus status={item.status} />
                </TableCell>
                <TableCell className="pr-6 text-right">
                  <Button size="sm" asChild>
                    <Link href={`/admin/kyc/${item.id}`}>Review Documents</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!requests.length && (
          <div className="flex min-h-64 items-center justify-center text-muted-foreground">
            No KYC requests match the selected filters.
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => !open && setPreview(null)}
      >
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {preview ? documentTypeLabel(preview) : "Identity document"}
            </DialogTitle>
            <DialogDescription>
              Quick preview for {preview?.fullName}. Open Review Documents for
              the verification checklist and approval actions.
            </DialogDescription>
          </DialogHeader>
          {preview?.documentUrl && (
            <AdminKycDocumentPreview
              key={preview.documentUrl}
              url={preview.documentUrl}
              name={preview.documentName}
              ownerName={preview.fullName}
              className="min-h-[65vh]"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function documentTypeLabel(request: AdminKycRequest) {
  const value = `${request.documentName} ${request.documentUrl ?? ""}`;
  if (/\.pdf(?:\s|$)/i.test(value)) return "PDF document";
  if (/\.png(?:\s|$)/i.test(value)) return "PNG image";
  if (/\.jpe?g(?:\s|$)/i.test(value)) return "JPEG image";
  if (/\.webp(?:\s|$)/i.test(value)) return "WebP image";
  return "Identity document";
}

function KycStatus({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "font-medium text-warning",
        status === "VERIFIED" && "text-success",
        status === "REJECTED" && "text-destructive",
      )}
    >
      ● {status === "PENDING" ? "In Review" : status.toLowerCase()}
    </span>
  );
}
