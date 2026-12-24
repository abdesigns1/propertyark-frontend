import { sign } from "node:crypto";
import { getBackendApiBaseUrl } from "@/lib/backend-url";

export const runtime = "nodejs";

type GaRow = {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
};
type GaReport = { rows?: GaRow[] };

const noStore = { "Cache-Control": "private, no-store" };

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: noStore });
}

function metric(row: GaRow | undefined, index = 0) {
  const value = Number(row?.metricValues?.[index]?.value ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function dimension(row: GaRow, index = 0) {
  return row.dimensionValues?.[index]?.value ?? "Unknown";
}

function base64url(value: string) {
  return Buffer.from(value).toString("base64url");
}

async function getGoogleAccessToken(clientEmail: string, privateKey: string) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claims}`;
  const signature = sign(
    "RSA-SHA256",
    Buffer.from(unsigned),
    privateKey,
  ).toString("base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Google OAuth returned ${response.status}`);
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token)
    throw new Error("Google OAuth returned no access token");
  return data.access_token;
}

async function getFederatedGoogleAccessToken(
  oidcToken: string,
  clientEmail: string,
  projectNumber: string,
  poolId: string,
  providerId: string,
) {
  const audience = `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${poolId}/providers/${providerId}`;
  const exchangeResponse = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      audience,
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
      scope: "https://www.googleapis.com/auth/cloud-platform",
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      subject_token: oidcToken,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!exchangeResponse.ok) {
    throw new Error(
      `Google token exchange returned ${exchangeResponse.status}`,
    );
  }
  const exchange = (await exchangeResponse.json()) as { access_token?: string };
  if (!exchange.access_token)
    throw new Error("Google token exchange returned no token");

  const impersonationResponse = await fetch(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(clientEmail)}:generateAccessToken`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${exchange.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        scope: ["https://www.googleapis.com/auth/analytics.readonly"],
        lifetime: "3600s",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!impersonationResponse.ok) {
    throw new Error(
      `Google service account impersonation returned ${impersonationResponse.status}`,
    );
  }
  const impersonation = (await impersonationResponse.json()) as {
    accessToken?: string;
  };
  if (!impersonation.accessToken)
    throw new Error("Google service account returned no token");
  return impersonation.accessToken;
}

export async function GET(request: Request) {
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  if (!bearer)
    return json({ error: "Sign in as an admin to view analytics." }, 401);

  const backendBaseUrl = getBackendApiBaseUrl();
  if (!backendBaseUrl)
    return json({ error: "Backend API is not configured." }, 503);

  try {
    const profileResponse = await fetch(`${backendBaseUrl}/users/profile`, {
      headers: { Authorization: `Bearer ${bearer}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (profileResponse.status === 401)
      return json({ error: "Session expired." }, 401);
    if (!profileResponse.ok)
      return json({ error: "Could not verify admin access." }, 502);
    const profile = (await profileResponse.json()) as {
      data?: { role?: string; isDeleted?: boolean };
    };
    if (
      profile.data?.role?.toUpperCase() !== "ADMIN" ||
      profile.data?.isDeleted
    ) {
      return json({ error: "Admin access required." }, 403);
    }

    const propertyId = process.env.GA4_PROPERTY_ID?.trim();
    const clientEmail = process.env.GA4_CLIENT_EMAIL?.trim();
    const privateKey = process.env.GA4_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const projectNumber = process.env.GCP_PROJECT_NUMBER?.trim();
    const poolId = process.env.GCP_WORKLOAD_IDENTITY_POOL_ID?.trim();
    const providerId = process.env.GCP_WORKLOAD_IDENTITY_PROVIDER_ID?.trim();
    const hasFederation = Boolean(
      projectNumber && /^\d+$/.test(projectNumber) && poolId && providerId,
    );
    if (
      !propertyId ||
      !/^\d+$/.test(propertyId) ||
      !clientEmail ||
      (!privateKey && !hasFederation)
    ) {
      return json(
        { error: "Google Analytics reporting is not configured yet." },
        503,
      );
    }

    const params = new URL(request.url).searchParams;
    const requestedPeriod = params.get("period") ?? "default";
    const period = [
      "default",
      "today",
      "week",
      "month",
      "year",
      "custom",
    ].includes(requestedPeriod)
      ? requestedPeriod
      : "default";
    const today = new Date();
    const dateString = (date: Date) => date.toISOString().slice(0, 10);
    let startDate: string;
    let endDate = "today";

    if (period === "custom") {
      const start = params.get("startDate") ?? "";
      const end = params.get("endDate") ?? "";
      const validDate = (value: string) =>
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
        dateString(new Date(`${value}T00:00:00Z`)) === value;
      // Client dates use the admin's local day, which may be ahead of UTC.
      const latestLocalToday = dateString(
        new Date(today.getTime() + 86_400_000),
      );
      if (
        !validDate(start) ||
        !validDate(end) ||
        start > end ||
        end > latestLocalToday
      ) {
        return json(
          { error: "Choose a valid date range ending today or earlier." },
          400,
        );
      }
      startDate = start;
      endDate = end;
    } else if (period === "default") {
      // GA4 launched in 2020; this covers all available GA4 history.
      startDate = "2020-01-01";
    } else if (period === "today") {
      startDate = "today";
    } else {
      const start = new Date(today);
      if (period === "week") start.setDate(today.getDate() - 6);
      if (period === "month") start.setMonth(today.getMonth() - 1);
      if (period === "year") start.setFullYear(today.getFullYear() - 1);
      startDate = dateString(start);
    }
    const rangeStart = startDate === "today" ? dateString(today) : startDate;
    const rangeEnd = endDate === "today" ? dateString(today) : endDate;
    const spanDays = Math.ceil(
      (Date.parse(`${rangeEnd}T00:00:00Z`) -
        Date.parse(`${rangeStart}T00:00:00Z`)) /
        86_400_000,
    );
    const trendDimension =
      period === "today" ? "dateHour" : spanDays > 120 ? "yearMonth" : "date";
    const dateRanges = [{ startDate, endDate }];
    const publicPagesOnly = {
      notExpression: {
        filter: {
          fieldName: "pagePath",
          stringFilter: {
            matchType: "FULL_REGEXP",
            value: "/(admin|staff)(/.*)?",
          },
        },
      },
    };
    let accessToken: string;
    if (hasFederation && projectNumber && poolId && providerId) {
      const oidcToken =
        request.headers.get("x-vercel-oidc-token") ??
        process.env.VERCEL_OIDC_TOKEN;
      if (!oidcToken) {
        return json(
          { error: "Vercel OIDC token is unavailable in this environment." },
          503,
        );
      }
      accessToken = await getFederatedGoogleAccessToken(
        oidcToken,
        clientEmail,
        projectNumber,
        poolId,
        providerId,
      );
    } else {
      accessToken = await getGoogleAccessToken(clientEmail, privateKey!);
    }
    const requests = [
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        metrics: [
          "activeUsers",
          "sessions",
          "screenPageViews",
          "newUsers",
          "engagementRate",
          "averageSessionDuration",
          "eventCount",
          "engagedSessions",
        ].map((name) => ({ name })),
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: trendDimension }],
        metrics: [{ name: "activeUsers" }, { name: "sessions" }],
        limit:
          trendDimension === "yearMonth" ? 240 : Math.max(24, spanDays + 1),
        orderBys: [{ dimension: { dimensionName: trendDimension } }],
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }],
        limit: 10,
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }],
        limit: 10,
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: "country" }, { name: "countryId" }],
        metrics: [{ name: "activeUsers" }],
        limit: 250,
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
        limit: 10,
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      },
      {
        dateRanges,
        dimensionFilter: publicPagesOnly,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        limit: 10,
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      },
    ];
    // GA4 accepts no more than five RunReport requests per batch.
    const batches = [requests.slice(0, 5), requests.slice(5)];
    const responses = await Promise.all(
      batches.map((batch) =>
        fetch(
          `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ requests: batch }),
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
          },
        ),
      ),
    );
    const failedResponse = responses.find((response) => !response.ok);
    if (failedResponse) {
      console.error(
        "Google Analytics report request failed",
        failedResponse.status,
      );
      return json(
        { error: "Google Analytics could not load the report." },
        502,
      );
    }
    const batchData = (await Promise.all(
      responses.map((response) => response.json()),
    )) as Array<{ reports?: GaReport[] }>;
    if (
      batchData[0].reports?.length !== batches[0].length ||
      batchData[1].reports?.length !== batches[1].length
    ) {
      return json(
        { error: "Google Analytics returned an incomplete report." },
        502,
      );
    }
    const reports = batchData.flatMap((batch) => batch.reports ?? []);
    const [summary, trend, pages, channels, countries, devices, events] =
      reports;
    const totals = summary.rows?.[0];
    return json({
      period,
      startDate: rangeStart,
      endDate: rangeEnd,
      trendGranularity: trendDimension,
      totals: {
        activeUsers: metric(totals),
        sessions: metric(totals, 1),
        views: metric(totals, 2),
        newUsers: metric(totals, 3),
        engagementRate: metric(totals, 4),
        averageSessionDuration: metric(totals, 5),
        events: metric(totals, 6),
        engagedSessions: metric(totals, 7),
      },
      trend: (trend.rows ?? []).map((row) => ({
        date: dimension(row),
        users: metric(row),
        sessions: metric(row, 1),
      })),
      pages: (pages.rows ?? []).map((row) => ({
        path: dimension(row),
        views: metric(row),
      })),
      channels: (channels.rows ?? []).map((row) => ({
        name: dimension(row),
        sessions: metric(row),
      })),
      countries: (countries.rows ?? []).map((row) => ({
        name: dimension(row),
        code: dimension(row, 1),
        users: metric(row),
      })),
      devices: (devices.rows ?? []).map((row) => ({
        name: dimension(row),
        users: metric(row),
      })),
      events: (events.rows ?? []).map((row) => ({
        name: dimension(row),
        count: metric(row),
      })),
    });
  } catch (error) {
    console.error(
      "Google Analytics reporting failed",
      error instanceof Error ? error.message : error,
    );
    return json({ error: "Google Analytics is temporarily unavailable." }, 502);
  }
}
