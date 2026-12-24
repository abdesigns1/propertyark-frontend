"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import {
  Activity,
  ChartNoAxesCombined,
  Clock3,
  Eye,
  Globe2,
  MousePointerClick,
  PanelsTopLeft,
  RefreshCw,
  Smartphone,
  Users,
  UserPlus,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AdminWorkspace } from "@/features/admin/components/admin-workspace";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChartContainer } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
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
const compact = new Intl.NumberFormat("en-NG", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const percent = new Intl.NumberFormat("en-NG", {
  style: "percent",
  maximumFractionDigits: 1,
});
const colors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];
const chartConfig = {
  users: { label: "Active users", color: "var(--chart-1)" },
  sessions: { label: "Sessions", color: "var(--chart-2)" },
};
const pieConfig = { value: { label: "Sessions", color: "var(--chart-1)" } };
const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--border)",
  backgroundColor: "var(--popover)",
  color: "var(--popover-foreground)",
  boxShadow: "0 12px 30px rgba(0, 0, 0, 0.10)",
};

function duration(seconds: number) {
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}m ${String(rounded % 60).padStart(2, "0")}s`;
}

function displayDate(value: string) {
  return /^\d{8}$/.test(value)
    ? `${value.slice(4, 6)}/${value.slice(6, 8)}`
    : value;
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
  const report = query.data;
  const totals = report?.totals;
  const loading = query.isPending;

  return (
    <AdminWorkspace>
      <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <ChartNoAxesCombined className="size-4" aria-hidden="true" />
              Audience intelligence
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Google Analytics
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Explore public website activity from your GA4 property. Admin and
              staff pages are excluded from these reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex rounded-xl border bg-card p-1 shadow-sm"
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
        </header>

        {query.isError ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/5 p-5"
          >
            <p className="font-medium">
              {setupRequired
                ? "Complete Google Analytics setup"
                : "Analytics report unavailable"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{errorMessage}</p>
            {setupRequired && (
              <div className="mt-4 flex flex-col gap-2 text-sm text-muted-foreground">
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
              className="mt-4"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : (
          <>
            <section
              aria-label="Traffic overview"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <MetricCard
                label="Active users"
                value={totals?.activeUsers}
                detail="Visitors who engaged with the site"
                icon={Users}
                loading={loading}
              />
              <MetricCard
                label="Sessions"
                value={totals?.sessions}
                detail="Visits started during this period"
                icon={Activity}
                loading={loading}
              />
              <MetricCard
                label="Page views"
                value={totals?.views}
                detail="Pages viewed across public routes"
                icon={Eye}
                loading={loading}
              />
              <MetricCard
                label="New users"
                value={totals?.newUsers}
                detail="First-time visitors in this period"
                icon={UserPlus}
                loading={loading}
              />
            </section>

            <section className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
              <VisitorsChart
                data={report?.trend}
                loading={loading}
                days={days}
              />
              <TrafficChannels items={report?.channels} loading={loading} />
            </section>

            <section aria-labelledby="engagement-heading">
              <div className="mb-4">
                <h2
                  id="engagement-heading"
                  className="text-xl font-semibold tracking-tight"
                >
                  Engagement overview
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  How visitors interact with public pages.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Engaged sessions"
                  value={totals?.engagedSessions}
                  detail="Sessions GA4 counted as engaged"
                  icon={MousePointerClick}
                  loading={loading}
                  compact
                />
                <MetricCard
                  label="Engagement rate"
                  value={totals?.engagementRate}
                  detail="Share of sessions that engaged"
                  icon={ChartNoAxesCombined}
                  loading={loading}
                  format={percent.format}
                  compact
                />
                <MetricCard
                  label="Avg. session duration"
                  value={totals?.averageSessionDuration}
                  detail="Average time per visit"
                  icon={Clock3}
                  loading={loading}
                  format={duration}
                  compact
                />
                <MetricCard
                  label="Events"
                  value={totals?.events}
                  detail="Tracked interactions on public pages"
                  icon={Zap}
                  loading={loading}
                  compact
                />
              </div>
            </section>

            <section className="grid gap-5 lg:grid-cols-2">
              <RankedCard
                title="Visitors by country"
                description="Where your audience is visiting from"
                icon={Globe2}
                items={report?.countries.map(({ name, users }) => ({
                  label: name,
                  value: users,
                }))}
                loading={loading}
                unit="users"
              />
              <DeviceCard items={report?.devices} loading={loading} />
            </section>
            <section className="grid gap-5 lg:grid-cols-2">
              <RankedCard
                title="Top pages"
                description="Public pages with the most views"
                icon={PanelsTopLeft}
                items={report?.pages.map(({ path, views }) => ({
                  label: path,
                  value: views,
                }))}
                loading={loading}
                unit="views"
              />
              <RankedCard
                title="Top events"
                description="Interactions recorded by GA4"
                icon={Zap}
                items={report?.events.map(({ name, count }) => ({
                  label: name.replaceAll("_", " "),
                  value: count,
                }))}
                loading={loading}
                unit="events"
              />
            </section>
            <p className="pb-2 text-xs leading-relaxed text-muted-foreground">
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

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  loading,
  format = number.format,
  compact = false,
}: {
  label: string;
  value?: number;
  detail: string;
  icon: typeof Users;
  loading: boolean;
  format?: (value: number) => string;
  compact?: boolean;
}) {
  return (
    <Card className="relative gap-0 border border-border/60 py-0 shadow-sm transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none">
      <div
        className="absolute inset-x-0 top-0 h-1 bg-primary/85"
        aria-hidden="true"
      />
      <CardContent className={compact ? "p-5" : "p-6"}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <span className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
        </div>
        {loading ? (
          <Skeleton className="mt-3 h-10 w-28" />
        ) : (
          <p className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {value == null ? "—" : format(value)}
          </p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {detail}
        </p>
      </CardContent>
    </Card>
  );
}

function VisitorsChart({
  data,
  loading,
  days,
}: {
  data?: Report["trend"];
  loading: boolean;
  days: number;
}) {
  const reduceMotion = useReducedMotion();
  const points = data?.map((item) => ({
    ...item,
    label: displayDate(item.date),
  }));
  return (
    <Card className="gap-0 border border-border/60 py-0 shadow-sm">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-5 sm:px-6">
        <div>
          <CardTitle className="text-lg font-semibold">
            Visitors over time
          </CardTitle>
          <CardDescription className="mt-1">
            Daily activity across the last {days} days
          </CardDescription>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <LegendDot color="bg-primary" label="Active users" />
          <LegendDot color="bg-secondary" label="Sessions" />
        </div>
      </CardHeader>
      <CardContent className="px-3 pt-6 pb-5 sm:px-6">
        {loading ? (
          <Skeleton className="h-[340px] w-full" />
        ) : points?.length ? (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[300px] w-full sm:h-[340px]"
            role="img"
            aria-label="Daily active users and sessions trend"
          >
            <AreaChart
              data={points}
              accessibilityLayer
              margin={{ left: -14, right: 8, top: 8 }}
            >
              <defs>
                <linearGradient id="ga-users-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.25}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0}
                  />
                </linearGradient>
                <linearGradient
                  id="ga-sessions-fill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0.15}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--chart-2)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="var(--border)"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                minTickGap={24}
                tickMargin={12}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => compact.format(value)}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }}
                formatter={(value, name) => [
                  number.format(Number(value)),
                  name === "users" ? "Active users" : "Sessions",
                ]}
              />
              <Area
                type="monotone"
                dataKey="sessions"
                stroke="var(--chart-2)"
                strokeWidth={2}
                fill="url(#ga-sessions-fill)"
                isAnimationActive={!reduceMotion}
                animationDuration={700}
              />
              <Area
                type="monotone"
                dataKey="users"
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                fill="url(#ga-users-fill)"
                isAnimationActive={!reduceMotion}
                animationDuration={700}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <EmptyChart>No visitor activity in this period.</EmptyChart>
        )}
      </CardContent>
    </Card>
  );
}

function TrafficChannels({
  items,
  loading,
}: {
  items?: Report["channels"];
  loading: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const total = items?.reduce((sum, item) => sum + item.sessions, 0) ?? 0;
  const slices =
    items
      ?.slice(0, 5)
      .map((item) => ({ name: item.name, value: item.sessions })) ?? [];
  const remaining =
    items?.slice(5).reduce((sum, item) => sum + item.sessions, 0) ?? 0;
  if (remaining > 0) slices.push({ name: "Other", value: remaining });
  return (
    <Card className="gap-0 border border-border/60 py-0 shadow-sm">
      <CardHeader className="border-b px-5 py-5 sm:px-6">
        <CardTitle className="text-lg font-semibold">
          Traffic channels
        </CardTitle>
        <CardDescription>How visitors arrive on PropertyArk</CardDescription>
      </CardHeader>
      <CardContent className="px-5 pt-4 pb-5 sm:px-6">
        {loading ? (
          <Skeleton className="mx-auto h-48 w-48 rounded-full" />
        ) : total ? (
          <div className="relative mx-auto h-48 w-48">
            <ChartContainer
              config={pieConfig}
              className="aspect-auto size-full"
              role="img"
              aria-label="Sessions by traffic channel"
            >
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={3}
                  strokeWidth={0}
                  isAnimationActive={!reduceMotion}
                  animationDuration={700}
                >
                  {slices.map((slice, index) => (
                    <Cell
                      key={slice.name}
                      fill={colors[index % colors.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => number.format(Number(value))}
                />
              </PieChart>
            </ChartContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold">
                {compact.format(total)}
              </span>
              <span className="text-xs text-muted-foreground">sessions</span>
            </div>
          </div>
        ) : (
          <EmptyChart>No channel data in this period.</EmptyChart>
        )}
        {!!total && (
          <ul className="mt-3 flex flex-col gap-3">
            {slices.map((item, index) => (
              <li
                key={item.name}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colors[index % colors.length] }}
                    aria-hidden="true"
                  />
                  <span className="truncate" title={item.name}>
                    {item.name}
                  </span>
                </span>
                <span className="shrink-0 font-medium">
                  {number.format(item.value)}{" "}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({percent.format(item.value / total)})
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function DeviceCard({
  items,
  loading,
}: {
  items?: Report["devices"];
  loading: boolean;
}) {
  const total = items?.reduce((sum, item) => sum + item.users, 0) ?? 0;
  return (
    <Card className="gap-0 border border-border/60 py-0 shadow-sm">
      <CardHeader className="flex items-start justify-between border-b px-5 py-5 sm:px-6">
        <div>
          <CardTitle className="text-lg font-semibold">
            Visitors by device
          </CardTitle>
          <CardDescription className="mt-1">
            The screens visitors use
          </CardDescription>
        </div>
        <Smartphone className="size-5 text-primary" aria-hidden="true" />
      </CardHeader>
      <CardContent className="px-5 py-5 sm:px-6">
        {loading ? (
          <Skeleton className="h-36 w-full" />
        ) : items?.length && total ? (
          <div className="flex flex-col gap-6">
            <div
              className="flex h-4 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label="Device share by users"
            >
              {items.map((item, index) => (
                <div
                  key={item.name}
                  className="h-full transition-[width] duration-700 motion-reduce:transition-none"
                  style={{
                    width: `${(item.users / total) * 100}%`,
                    backgroundColor: colors[index % colors.length],
                  }}
                  title={`${item.name}: ${number.format(item.users)} users`}
                />
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {items.map((item, index) => (
                <div
                  key={item.name}
                  className="rounded-xl border bg-muted/20 p-4"
                >
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: colors[index % colors.length] }}
                      aria-hidden="true"
                    />
                    <span className="capitalize">{item.name}</span>
                  </div>
                  <p className="mt-3 text-2xl font-semibold">
                    {number.format(item.users)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {percent.format(item.users / total)} of device breakdown
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <EmptyChart>No device data in this period.</EmptyChart>
        )}
      </CardContent>
    </Card>
  );
}

function RankedCard({
  title,
  description,
  icon: Icon,
  items,
  loading,
  unit,
}: {
  title: string;
  description: string;
  icon: typeof Users;
  items?: Array<{ label: string; value: number }>;
  loading: boolean;
  unit: string;
}) {
  const max = Math.max(1, ...(items?.map((item) => item.value) ?? []));
  return (
    <Card className="gap-0 border border-border/60 py-0 shadow-sm">
      <CardHeader className="flex items-start justify-between border-b px-5 py-5 sm:px-6">
        <div>
          <CardTitle className="text-lg font-semibold">{title}</CardTitle>
          <CardDescription className="mt-1">{description}</CardDescription>
        </div>
        <Icon className="size-5 text-primary" aria-hidden="true" />
      </CardHeader>
      <CardContent className="px-5 py-3 sm:px-6">
        {loading ? (
          <div className="flex flex-col gap-4 py-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-11 w-full" />
            ))}
          </div>
        ) : items?.length ? (
          <ol className="divide-y">
            {items.map((item, index) => (
              <li
                key={`${item.label}-${index}`}
                className="group flex items-center gap-3 py-3 transition-colors hover:bg-muted/30"
              >
                <span className="w-5 shrink-0 text-xs font-medium text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                    <span
                      className="min-w-0 truncate font-medium"
                      title={item.label}
                    >
                      {item.label}
                    </span>
                    <span
                      className="shrink-0 font-semibold tabular-nums"
                      aria-label={`${number.format(item.value)} ${unit}`}
                    >
                      {number.format(item.value)}
                    </span>
                  </div>
                  <Progress
                    value={(item.value / max) * 100}
                    className="h-1.5"
                    aria-label={`${item.label} relative to the top entry`}
                  />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyChart>No data in this period.</EmptyChart>
        )}
      </CardContent>
    </Card>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={`size-2.5 rounded-full ${color}`} aria-hidden="true" />
      {label}
    </span>
  );
}

function EmptyChart({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-40 items-center justify-center text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
