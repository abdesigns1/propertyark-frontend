# Admin Google Analytics setup

The `/admin/google-analytics` page reads GA4 reports through a server route. The existing `NEXT_PUBLIC_GA_MEASUREMENT_ID` only sends website events; it cannot read reports.

Enable the **Google Analytics Data API**, **Security Token Service API**, and **IAM Service Account Credentials API** in Google Cloud. In GA4 **Admin → Property access management**, grant the service account **Viewer** access to the property.

Configure [Vercel OIDC Workload Identity Federation](https://vercel.com/docs/oidc/gcp) in the Google Cloud project. Map `google.subject` to `assertion.sub`, then grant the exact production principal the **Workload Identity User** role on the existing service account. The PropertyArk production subject is `owner:propertyark:project:propertyark:environment:production`.

Set these **server-only** environment variables in the Vercel project for Production, then redeploy:

| Variable                            | Value                                                 |
| ----------------------------------- | ----------------------------------------------------- |
| `GA4_PROPERTY_ID`                   | Numeric GA4 property ID (not the `G-` measurement ID) |
| `GA4_CLIENT_EMAIL`                  | Existing Google Cloud service account email           |
| `GCP_PROJECT_NUMBER`                | Numeric Google Cloud project number                   |
| `GCP_WORKLOAD_IDENTITY_POOL_ID`     | Workload identity pool ID (`vercel`)                  |
| `GCP_WORKLOAD_IDENTITY_PROVIDER_ID` | OIDC provider ID (`vercel`)                           |

The server exchanges Vercel's short-lived OIDC token for Google access and impersonates the service account. No downloadable private key is required. For local development, a linked Vercel project can supply `VERCEL_OIDC_TOKEN` via `vercel env pull`.

The page provides 7, 28, and 90 day reports for active users, sessions, views, new users, engagement, session duration, events, daily visitors, top pages, traffic channels, countries, and devices. Only logged-in admins can call its report route. A missing setup or Google API error appears in the page; credentials are never sent to the browser.

The frontend does not mount the GA tag on `/admin` or `/staff` pages or for signed-in admin/staff accounts. It also sets Google's `ga-disable` flag when those users navigate from a public page. The report API filters `/admin` and `/staff` page paths from current and historical results. Historical records remain in the main GA4 property and cannot be deleted by a report filter. Public page views are sent manually on Next.js navigation. In the GA4 web data stream, disable **Enhanced measurement → Page views → Page changes based on browser history events** to prevent duplicate public page views and an automatic internal page view before the frontend updates the disable flag on client navigation. PropertyArk account counts come from the backend and will differ from GA4 users.
