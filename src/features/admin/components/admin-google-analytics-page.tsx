"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Eye,
  RefreshCw,
  Users,
  UserPlus,
  Clock3,
  MousePointerClick,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/services/axios";
import { useAuthStore } from "@/store/auth.store";

type Report = {
  days: number;
  totals: {
    activeUsers: number;
    sessions: number;
    views: number;
    newUsers: number;
    engagementRate: number;
    averageSessionDuration: number;
    events: number;
    engagedSessions: number;
  };
  trend: Array<{ date: string; users: number; sessions: number }>;
  pages: Array<{ path: string; views: number }>;
  channels: Array<{ name: string; sessions: number }>;
  countries: Array<{ name: string; users: number }>;
  devices: Array<{ name: string; users: number }>;
  events: Array<{ name: string; count: number }>;
};

const periods = [7, 28, 90] as const;
const number = new Intl.NumberFormat("en-NG");
const percentage = new Intl.NumberFormat("en-NG", {
  style: "percent",
  maximumFractionDigits: 1,
});

function duration(seconds: number) {
  const rounded = Math.round(seconds);
  const minutes = Math.floor(rounded / 60);
  return `${minutes}m ${String(rounded % 60).padStart(2, "0")}s`;
}

function displayDate(value: string) {
  if (!/^\d{8}$/.test(value)) return value;
  return `${value.slice(4, 6)}/${value.slice(6, 8)}`;
}

export function AdminGoogleAnalyticsPage() {
  const [days, setDays] = useState<(typeof periods)[number]>(28);
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const query = useQuery({
    queryKey: ["admin-google-analytics", userId, days],
    queryFn: async () => {
      const response = await api.get<Report>("/api/admin/google-analytics", {
        baseURL: window.location.origin,
        params: { days },
      });
      return response.data;
    },
    enabled: authenticated && role === "admin",
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
  const error = query.error as {
    response?: { status?: number; data?: { error?: string } };
  } | null;
  const errorMessage =
    error?.response?.data?.error ?? "The report could not be loaded.";
  const setupRequired =
    error?.response?.status === 503 &&
    errorMessage === "Google Analytics reporting is not configured yet.";
  const totals = query.data?.totals;

  return (
    <AdminWorkspace>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Google Analytics
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Public website visitors and traffic from your GA4 property. Admin
              and staff pages are excluded from these reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex rounded-lg border p-1"
              aria-label="Report period"
            >
              {periods.map((period) => (
                <Button
                  key={period}
                  size="sm"
                  variant={days === period ? "default" : "ghost"}
                  onClick={() => setDays(period)}
                  aria-pressed={days === period}
                >
                  {period} days
                </Button>
              ))}
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label="Refresh report"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
            </Button>
          </div>
        </div>

        {query.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-5"
          >
            <p className="font-medium">
              {setupRequired
                ? "Complete Google Analytics setup"
                : "Analytics report unavailable"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage}</p>
            {setupRequired && (
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                <p>
                  The website tracking ID is already configured. Reading reports
                  also requires a numeric GA4 property ID and a Google service
                  account with Viewer access to that property.
                </p>
                <p>
                  Add <code>GA4_PROPERTY_ID</code>,{" "}
                  <code>GA4_CLIENT_EMAIL</code>, <code>GCP_PROJECT_NUMBER</code>
                  , <code>GCP_WORKLOAD_IDENTITY_POOL_ID</code>, and{" "}
                  <code>GCP_WORKLOAD_IDENTITY_PROVIDER_ID</code> to the Vercel
                  environment, grant the Vercel identity access to the service
                  account, then redeploy.
                </p>
              </div>
            )}
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Active users",
                  value: totals?.activeUsers,
                  icon: Users,
                },
                { label: "Sessions", value: totals?.sessions, icon: Activity },
                { label: "Page views", value: totals?.views, icon: Eye },
                { label: "New users", value: totals?.newUsers, icon: UserPlus },
                {
                  label: "Engaged sessions",
                  value: totals?.engagedSessions,
                  icon: MousePointerClick,
                },
                {
                  label: "Engagement rate",
                  value: totals?.engagementRate,
                  icon: ChartNoAxesCombined,
                  format: percentage.format,
                },
                {
                  label: "Avg. session duration",
                  value: totals?.averageSessionDuration,
                  icon: Clock3,
                  format: duration,
                },
                { label: "Events", value: totals?.events, icon: Activity },
              ].map(({ label, value, icon: Icon, format }) => (
                <Card key={label}>
                  <CardContent className="space-y-3 pt-6">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>{label}</span>
                      <Icon className="size-5 text-primary" />
                    </div>
                    {query.isPending ? (
                      <Skeleton className="h-9 w-20" />
                    ) : (
                      <p className="text-3xl font-semibold">
                        {value == null
                          ? "—"
                          : format
                            ? format(value)
                            : number.format(value)}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Visitors over time</CardTitle>
              </CardHeader>
              <CardContent>
                {query.isPending ? (
                  <Skeleton className="h-72 w-full" />
                ) : query.data?.trend.length ? (
                  <div
                    className="h-72 w-full"
                    role="img"
                    aria-label="Daily active users trend"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={query.data.trend.map((item) => ({
                          ...item,
                          label: displayDate(item.date),
                        }))}
                      >
                        <defs>
                          <linearGradient
                            id="ga-users"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="var(--primary)"
                              stopOpacity={0.25}
                            />
                            <stop
                              offset="100%"
                              stopColor="var(--primary)"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                          minTickGap={20}
                        />
                        <YAxis
                          allowDecimals={false}
                          tickLine={false}
                          axisLine={false}
                          width={35}
                        />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="users"
                          name="Active users"
                          stroke="var(--primary)"
                          fill="url(#ga-users)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-16 text-center text-sm text-muted-foreground">
                    No visitor activity in this period.
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Top pages</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportList
                    items={query.data?.pages.map(({ path, views }) => ({
                      label: path,
                      value: views,
                    }))}
                    loading={query.isPending}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Traffic channels</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportList
                    items={query.data?.channels.map(({ name, sessions }) => ({
                      label: name,
                      value: sessions,
                    }))}
                    loading={query.isPending}
                  />
                </CardContent>
              </Card>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Visitors by country</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportList
                    items={query.data?.countries.map(({ name, users }) => ({
                      label: name,
                      value: users,
                    }))}
                    loading={query.isPending}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Visitors by device</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportList
                    items={query.data?.devices.map(({ name, users }) => ({
                      label: name,
                      value: users,
                    }))}
                    loading={query.isPending}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Top events</CardTitle>
                </CardHeader>
                <CardContent>
                  <ReportList
                    items={query.data?.events.map(({ name, count }) => ({
                      label: name.replaceAll("_", " "),
                      value: count,
                    }))}
                    loading={query.isPending}
                  />
                </CardContent>
              </Card>
            </div>
            <p className="text-xs text-muted-foreground">
              These reports exclude admin and staff page paths, including older
              visits. GA4 historical data remains in the main Google Analytics
              property. GA4 figures can differ from PropertyArk account totals.
            </p>
          </>
        )}
      </main>
    </AdminWorkspace>
  );
}

function ReportList({
  items,
  loading,
}: {
  items?: Array<{ label: string; value: number }>;
  loading: boolean;
}) {
  if (loading)
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  if (!items?.length)
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No data in this period.
      </p>
    );
  return (
    <ol className="divide-y">
      {items.map((item, index) => (
        <li
          key={`${item.label}-${index}`}
          className="flex items-center justify-between gap-3 py-3 text-sm"
        >
          <span className="min-w-0 truncate" title={item.label}>
            {item.label}
          </span>
          <span className="shrink-0 font-semibold">
            {number.format(item.value)}
          </span>
        </li>
      ))}
    </ol>
  );
}
