import "server-only";

import type {
  AvailablePropertiesResponse,
  PropertyApiItem,
} from "@/features/properties/types/api";
import { normalizePropertyResponse } from "@/features/properties/utils/normalize-property-response";
import type { Property } from "@/features/properties/types";

const RETRY_DELAYS_MS = [0, 1_000, 2_000] as const;
const PUBLIC_PROPERTY_CACHE_SECONDS = 5 * 60;

export interface AvailablePropertyServerFilters {
  listingType?: string;
  type?: string;
  city?: string;
  state?: string;
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  search?: string;
}

interface AvailablePropertyServerOptions extends AvailablePropertyServerFilters {
  page?: number;
  limit?: number;
}

async function fetchWithRetry(url: URL) {
  let lastError: unknown;

  for (const delay of RETRY_DELAYS_MS) {
    if (delay) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    try {
      const response = await fetch(url, {
        next: {
          revalidate: PUBLIC_PROPERTY_CACHE_SECONDS,
          tags: ["public-property-catalogue"],
        },
        signal: AbortSignal.timeout(30_000),
      });
      // Retry transient hosted-service failures; validation and authorization
      // responses should be returned immediately to avoid hiding real issues.
      if (response.ok || response.status < 500) return response;
      lastError = new Error(`Property service returned ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error("The property service is temporarily unavailable.", {
    cause: lastError,
  });
}

export async function getAvailablePropertiesServer({
  page = 1,
  limit = 100,
  ...filters
}: AvailablePropertyServerOptions = {}) {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured");

  const url = new URL(`${baseUrl.replace(/\/$/, "")}/properties/available`);
  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", String(limit));
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetchWithRetry(url);
  if (!response.ok)
    throw new Error(`Unable to load available properties (${response.status})`);

  const payload = (await response.json()) as AvailablePropertiesResponse;
  return {
    properties: payload.data.properties.map(normalizePropertyResponse),
    pagination: payload.data.pagination,
  };
}

export async function getAllAvailablePropertiesServer(
  filters: AvailablePropertyServerFilters = {},
) {
  const firstPage = await getAvailablePropertiesServer({
    ...filters,
    page: 1,
    limit: 100,
  });
  const pageCount = firstPage.pagination.pages;

  if (pageCount <= 1) return firstPage.properties;

  const remainingPages = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) =>
      getAvailablePropertiesServer({
        ...filters,
        page: index + 2,
        limit: 100,
      }),
    ),
  );

  return [
    ...firstPage.properties,
    ...remainingPages.flatMap((page) => page.properties),
  ];
}

export interface PublicVendorProfile {
  id: string;
  name: string;
  avatarUrl: string | null;
  phone: string | null;
  businessName: string | null;
  about: string | null;
  location: string | null;
  isVerified: boolean;
  serviceAreas: string[];
  listingPurposes: Property["purpose"][];
  properties: Property[];
}

function firstPropertyValue(
  properties: Property[],
  select: (property: Property) => string | undefined,
) {
  for (const property of properties) {
    const value = select(property)?.trim();
    if (value) return value;
  }
  return null;
}

/**
 * Builds the public vendor profile strictly from the already-public property
 * catalogue. This avoids exposing the authenticated/admin user endpoints and
 * automatically gains richer profile fields if the listing API adds them.
 */
export async function getPublicVendorProfileServer(vendorId: string) {
  const allProperties = await getAllAvailablePropertiesServer();
  const properties = allProperties.filter(
    (property) => property.vendorId === vendorId,
  );

  if (!properties.length) return null;

  const serviceAreas = [
    ...new Set(
      properties
        .map(({ location }) =>
          [location.city, location.state].filter(Boolean).join(", "),
        )
        .filter(Boolean),
    ),
  ];

  return {
    id: vendorId,
    name:
      firstPropertyValue(properties, (property) => property.vendorName) ??
      "PropertyArk Vendor",
    avatarUrl: firstPropertyValue(
      properties,
      (property) => property.vendorAvatarUrl,
    ),
    phone: firstPropertyValue(properties, (property) => property.vendorPhone),
    businessName: firstPropertyValue(
      properties,
      (property) => property.vendorBusinessName,
    ),
    about: firstPropertyValue(properties, (property) => property.vendorBio),
    location:
      firstPropertyValue(properties, (property) => property.vendorLocation) ??
      serviceAreas[0] ??
      null,
    // Vendors must complete identity verification before a listing can enter
    // the public catalogue. Prefer an explicit vendor flag when the API sends
    // one, with the public listing verification as the current contract fallback.
    isVerified: properties.some(
      (property) =>
        property.vendorIsVerified === true || property.isVerified === true,
    ),
    serviceAreas,
    listingPurposes: [
      ...new Set(properties.map((property) => property.purpose)),
    ],
    properties,
  } satisfies PublicVendorProfile;
}

function featuredRows(payload: unknown): PropertyApiItem[] {
  if (Array.isArray(payload)) return payload as PropertyApiItem[];
  if (!payload || typeof payload !== "object") return [];

  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;

  return (
    ([
      root.data,
      data?.properties,
      data?.items,
      data?.results,
      root.properties,
    ].find(Array.isArray) as PropertyApiItem[] | undefined) ?? []
  );
}

export async function getFeaturedPropertiesServer() {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured");

  const url = new URL(`${baseUrl.replace(/\/$/, "")}/credit-points/featured`);
  let response: Response;
  try {
    response = await fetchWithRetry(url);
  } catch {
    // Featured metadata is supplementary and must not make an otherwise
    // available property detail page fail.
    return [];
  }
  if (!response.ok) return [];

  const payload = (await response.json()) as unknown;
  return featuredRows(payload).map(normalizePropertyResponse);
}
