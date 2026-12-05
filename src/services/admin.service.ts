import { api } from "@/services/axios";
import { trustedUploadProxyUrl } from "@/lib/property-media-security";

export interface AdminProperty {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  listingStatus: "ACTIVE" | "PENDING" | "REJECTED" | string;
  vendor?: { fullName?: string };
  priceDisplay?: { amount?: number; display?: string; currency?: string };
}

export interface DashboardGrowthPoint {
  date: string;
  dayShort: string;
  newUsers?: number;
  totalUsers?: number;
  newListings?: number;
  totalListings?: number;
  revenue?: number;
}

export interface AdminDashboardData {
  dashboardStats: {
    totalUsers?: number;
    activeVendors: number;
    totalProperties: number;
    pendingReviews: number;
  };
  growthRevenue: {
    userGrowth: DashboardGrowthPoint[];
    listingGrowth: DashboardGrowthPoint[];
  };
  properties: AdminProperty[];
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  isVerified: boolean;
  ninVerificationStatus?: string;
  createdAt: string;
  updatedAt?: string;
  lastLogin?: string | null;
  phone?: string | null;
  location?: string | null;
  avatar?: string | null;
  status?: string | null;
  isSuspended?: boolean;
  ninPhoto?: string | null;
  ninPhotoUrl?: string | null;
  ninRejectionReason?: string | null;
}

export interface AdminUserStats {
  total: number;
  verified: number;
  pending: number;
  suspended: number;
  active: number;
}

export interface AdminKycRequest {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  submittedAt: string;
  documentUrl: string | null;
  documentName: string;
  rejectionReason?: string | null;
  phone?: string | null;
  location?: string | null;
}

export interface AdminKycStats {
  pending: number;
  rejected: number;
  verified: number;
  verifiedToday: number;
  averageProcessingHours: number;
}

export interface AdminKycFilters {
  status?: string;
  role?: string;
}

export interface AdminManagedProperty {
  id: string;
  name: string;
  type: string;
  listingType: string;
  status: string;
  listingStatus: string;
  address: string;
  city: string;
  state: string;
  createdAt: string;
  updatedAt?: string;
  submittedAt?: string | null;
  resubmittedAt?: string | null;
  lastSubmittedAt?: string | null;
  moderationSubmittedAt?: string | null;
  reviewSubmittedAt?: string | null;
  pendingAt?: string | null;
  rentAmount: number | null;
  salePrice: number | null;
  landFee: number | null;
  shortletAmount: number | null;
  isFeatured?: boolean;
  featuredAt?: string | null;
  featuredUntil?: string | null;
  featureExpiresAt?: string | null;
  featurePoints?: number | null;
  pointsCharged?: number | null;
  media?: Array<{ id: string; type: string; url: string; isPrimary: boolean }>;
  vendor?: {
    id: string;
    fullName: string;
    email: string;
    avatar?: string | null;
  };
}

export interface AdminPropertyManagementData {
  properties: AdminManagedProperty[];
  stats: {
    totalListings: number;
    pendingReviews: number;
    activeListings: number;
    rejectedListings: number;
  };
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface AdminUsersPageData {
  users: AdminUser[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

interface ApiEnvelope<T> {
  data: T;
}

type UnknownRecord = Record<string, unknown>;

const KYC_DOCUMENT_SESSION_PREFIX = "propertyark-admin-kyc-document:";

function record(value: unknown): UnknownRecord {
  return value && typeof value === "object" ? (value as UnknownRecord) : {};
}

function text(source: UnknownRecord, keys: string[], fallback = "") {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return fallback;
}

function number(source: UnknownRecord, keys: string[]) {
  for (const key of keys) {
    const value = Number(source[key]);
    if (Number.isFinite(value)) return value;
  }
  return 0;
}

function nestedNumber(value: unknown, keys: string[]): number | undefined {
  const expectedKeys = new Set(keys.map((key) => key.toLowerCase()));
  const queue: unknown[] = [value];

  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== "object") continue;

    for (const [key, candidate] of Object.entries(record(current))) {
      if (expectedKeys.has(key.toLowerCase())) {
        const parsed = Number(candidate);
        if (Number.isFinite(parsed)) return parsed;
      }

      if (candidate && typeof candidate === "object") queue.push(candidate);
    }
  }

  return undefined;
}

function getUsersPage(page = 1, limit = 4) {
  return api
    .get<ApiEnvelope<AdminUsersPageData>>("/users/", {
      params: { page, limit },
    })
    .then(({ data }) => data.data);
}

async function getAllUsers() {
  const pageSize = 100;
  const firstPage = await getUsersPage(1, pageSize);

  if (firstPage.pagination.pages <= 1) {
    return firstPage.users;
  }

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.pagination.pages - 1 }, (_, index) =>
      getUsersPage(index + 2, pageSize),
    ),
  );

  return [firstPage, ...remainingPages].flatMap((page) => page.users);
}

const KYC_DOCUMENT_KEYS = [
  "ninPhoto",
  "ninPhotoUrl",
  "ninImage",
  "ninImageUrl",
  "ninDocument",
  "ninDocumentUrl",
  "identityPhoto",
  "identityPhotoUrl",
  "identityDocument",
  "identityDocumentUrl",
  "idDocument",
  "idDocumentUrl",
  "documentUrl",
  "document",
  "fileUrl",
  "file",
  "secureUrl",
  "signedUrl",
  "downloadUrl",
  "publicUrl",
  "imageUrl",
  "url",
] as const;

function kycDocumentUrlFrom(value: unknown, depth = 0): string | null {
  if (depth > 5) return null;
  if (typeof value === "string" && value.trim()) {
    return normalizeKycDocumentUrl(value);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = kycDocumentUrlFrom(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const source = record(value);
  if (depth > 0) {
    const bucket = text(source, ["bucket", "bucketName", "bucket_name"]);
    const objectKey = text(source, [
      "key",
      "objectKey",
      "object_key",
      "storageKey",
      "storage_key",
    ]).replace(/^\/+/, "");
    if (bucket.toLowerCase().startsWith("propertyark") && objectKey) {
      const region = text(source, ["region", "awsRegion", "aws_region"]);
      const encodedKey = objectKey
        .split("/")
        .map((segment) => encodeURIComponent(segment))
        .join("/");
      const storageUrl = `https://${bucket}.s3${region ? `.${region}` : ""}.amazonaws.com/${encodedKey}`;
      const found = normalizeKycDocumentUrl(storageUrl);
      if (found) return found;
    }
  }
  for (const key of KYC_DOCUMENT_KEYS) {
    const candidate = source[key];
    if (candidate === undefined || candidate === null) continue;
    const found = kycDocumentUrlFrom(candidate, depth + 1);
    if (found) return found;
  }

  for (const [key, candidate] of Object.entries(source)) {
    if (
      !/(nin|kyc|identity|document|photo|upload|attachment|media)/i.test(key) ||
      candidate === undefined ||
      candidate === null
    ) {
      continue;
    }
    const found = kycDocumentUrlFrom(candidate, depth + 1);
    if (found) return found;
  }
  return null;
}

function kycDocumentUrl(...sources: unknown[]): string | null {
  for (const source of sources) {
    const found = kycDocumentUrlFrom(source);
    if (found) return found;
  }
  return null;
}

function normalizeKycDocumentUrl(url: string) {
  return trustedUploadProxyUrl(url, "kyc");
}

function kycDocumentName(url: string | null, fallback: string) {
  if (!url) return fallback;
  try {
    const parsed = new URL(url, "http://propertyark.local");
    const remoteSource = parsed.searchParams.get("source");
    const pathname = remoteSource
      ? new URL(remoteSource).pathname
      : parsed.pathname;
    return decodeURIComponent(pathname.split("/").pop() || fallback);
  } catch {
    return fallback;
  }
}

const KYC_ACTIVITY_DATE_KEYS = [
  "reuploadedAt",
  "reUploadAt",
  "resubmittedAt",
  "ninUploadedAt",
  "ninSubmittedAt",
  "uploadedAt",
  "submittedAt",
  "updatedAt",
  "createdAt",
] as const;

function dateValue(source: UnknownRecord) {
  return KYC_ACTIVITY_DATE_KEYS.reduce((latest, key) => {
    const value = source[key];
    if (typeof value !== "string" && !(value instanceof Date)) return latest;

    const timestamp = new Date(value).getTime();
    return Number.isFinite(timestamp) ? Math.max(latest, timestamp) : latest;
  }, Number.NEGATIVE_INFINITY);
}

function latestKycDocument(...sources: unknown[]) {
  const candidates = sources.flatMap((value) => {
    const source = record(value);
    return [
      source.documents,
      source.ninDocuments,
      source.identityDocuments,
      source.uploads,
    ].flatMap((items) => (Array.isArray(items) ? items : []));
  });

  return candidates.reduce<UnknownRecord>((latest, candidate) => {
    const document = record(candidate);
    const type = text(document, ["type", "documentType"]);
    if (type && !/(nin|identity|kyc)/i.test(type)) return latest;

    return dateValue(document) > dateValue(latest) ? document : latest;
  }, {});
}

function latestKycActivityAt(...sources: unknown[]) {
  const timestamp = sources.reduce<number>((latest, value) => {
    return Math.max(latest, dateValue(record(value)));
  }, Number.NEGATIVE_INFINITY);

  return Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : new Date(0).toISOString();
}

function cachedKycDocumentUrl(id: string) {
  if (!id || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(`${KYC_DOCUMENT_SESSION_PREFIX}${id}`);
  } catch {
    return null;
  }
}

function rememberKycDocumentUrl(ids: string[], url: string | null) {
  if (!url || typeof window === "undefined") return;
  try {
    ids
      .filter(Boolean)
      .forEach((id) =>
        window.sessionStorage.setItem(
          `${KYC_DOCUMENT_SESSION_PREFIX}${id}`,
          url,
        ),
      );
  } catch {
    // The review can continue without the tab-scoped document cache.
  }
}

function normalizeKycRequest(value: unknown): AdminKycRequest {
  const source = record(value);
  const user = record(source.user ?? source.vendor ?? source.account);
  // A vendor account can be much older than its latest NIN document. Using the
  // newest document keeps re-submissions at the front of the admin queue.
  const latestDocument = latestKycDocument(source, user);
  const id = text(source, ["id", "_id", "verificationId"]);
  const userId = text(
    source,
    ["userId", "vendorId"],
    text(user, ["id", "_id"], id),
  );
  const endpointDocumentUrl = kycDocumentUrl(
    latestDocument,
    source,
    user,
    source.document,
    source.nin,
    source.kyc,
    source.verification,
  );
  const documentUrl =
    endpointDocumentUrl ??
    cachedKycDocumentUrl(userId) ??
    cachedKycDocumentUrl(id);
  rememberKycDocumentUrl([userId, id], documentUrl);
  return {
    id: id || userId,
    userId,
    fullName: text(
      source,
      ["fullName", "name"],
      text(user, ["fullName", "name"], "Unnamed account"),
    ),
    email: text(source, ["email"], text(user, ["email"])),
    role: text(source, ["role", "userType"], text(user, ["role"], "VENDOR")),
    status: text(
      source,
      ["status", "ninVerificationStatus"],
      "PENDING",
    ).toUpperCase(),
    submittedAt: latestKycActivityAt(latestDocument, source, user),
    documentUrl,
    documentName: text(
      latestDocument,
      ["documentName", "fileName", "name"],
      text(
        source,
        ["documentName", "fileName"],
        kycDocumentName(documentUrl, `Identity-${userId || id}`),
      ),
    ),
    rejectionReason: text(source, ["rejectionReason"]) || null,
    phone: text(source, ["phone"], text(user, ["phone"])) || null,
    location:
      text(
        source,
        ["location", "address"],
        text(user, ["location", "address"]),
      ) || null,
  };
}

function unwrapKycRequests(value: unknown) {
  const root = record(value);
  const data = root.data ?? value;
  const payload = record(data);
  const rows = (
    Array.isArray(data)
      ? data
      : ([
          payload.verifications,
          payload.pendingVerifications,
          payload.pending,
          payload.requests,
          payload.items,
          payload.users,
          payload.vendors,
        ].find(Array.isArray) ?? [])
  ) as unknown[];
  const pagination = record(payload.pagination);
  const requests = rows.map(normalizeKycRequest);
  return {
    requests,
    pagination: {
      page: number(pagination, ["page"]) || 1,
      limit: number(pagination, ["limit"]) || 20,
      total: number(pagination, ["total"]) || requests.length,
      pages: number(pagination, ["pages"]) || 1,
    },
  };
}

function userToKycRequest(user: AdminUser): AdminKycRequest | null {
  if (user.role?.toUpperCase() !== "VENDOR") return null;

  const status = user.ninVerificationStatus?.toUpperCase();
  if (!status) return null;

  const endpointDocumentUrl = kycDocumentUrl(
    user,
    record(user).document,
    record(user).nin,
    record(user).kyc,
    record(user).verification,
  );
  const documentUrl = endpointDocumentUrl ?? cachedKycDocumentUrl(user.id);
  // A default PENDING status is not proof that a vendor submitted KYC.
  // Keep historical verified/rejected records, but exclude untouched accounts.
  if (status === "PENDING" && !documentUrl) return null;
  rememberKycDocumentUrl([user.id], documentUrl);

  return {
    id: user.id,
    userId: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status,
    submittedAt: user.updatedAt ?? user.createdAt,
    documentUrl,
    documentName: kycDocumentName(
      documentUrl,
      `Identity-${user.fullName.replaceAll(" ", "-")}`,
    ),
    rejectionReason: user.ninRejectionReason ?? null,
    phone: user.phone,
    location: user.location,
  };
}

function matchesKycFilters(request: AdminKycRequest, filters: AdminKycFilters) {
  const status = filters.status?.toUpperCase();
  const role = filters.role?.toUpperCase();

  return (
    (!status || status === "ALL" || request.status === status) &&
    (!role ||
      role === "ALL" ||
      request.role.toUpperCase() === role ||
      (role === "USER" && request.role.toUpperCase() === "BUYER"))
  );
}

interface AdminPropertyManagementParams {
  page?: number;
  limit?: number;
  status?: string;
}

function getPropertyManagementPage({
  page = 1,
  limit = 10,
  status,
}: AdminPropertyManagementParams) {
  return api
    .get<ApiEnvelope<AdminPropertyManagementData>>("/admin/property-stats", {
      params: { page, limit, status: status === "ALL" ? undefined : status },
    })
    .then(({ data }) => data.data);
}

function validTimestamp(value?: string | null) {
  const timestamp = new Date(value ?? "").getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Returns the timestamp that represents a property entering the admin review
 * queue. A property's generic `updatedAt` is deliberately ignored after
 * moderation because read/view tracking can update it and must not reorder the
 * management table.
 */
export function adminPropertyQueueActivityTime(property: AdminManagedProperty) {
  const createdAt = validTimestamp(property.createdAt) ?? 0;
  const submissionTimes = [
    property.submittedAt,
    property.resubmittedAt,
    property.lastSubmittedAt,
    property.moderationSubmittedAt,
    property.reviewSubmittedAt,
    property.pendingAt,
  ]
    .map(validTimestamp)
    .filter((timestamp): timestamp is number => timestamp !== null);

  if (submissionTimes.length) {
    return Math.max(createdAt, ...submissionTimes);
  }

  const approvalStatus = (property.listingStatus || "").toUpperCase();
  if (approvalStatus === "PENDING") {
    // Until the API exposes a dedicated resubmission timestamp consistently,
    // updatedAt is a safe fallback only for items actively awaiting review.
    return validTimestamp(property.updatedAt) ?? createdAt;
  }

  return createdAt;
}

export const adminService = {
  getDashboard: () =>
    api
      .get<ApiEnvelope<AdminDashboardData>>("/admin/dashboard")
      .then(({ data }) => data.data),

  getUsers: getUsersPage,

  // Use the unfiltered users endpoint as the canonical all-account total.
  getUserTotal: () => getUsersPage(1, 1).then((data) => data.pagination.total),

  getAllUsers,

  getUserById: (userId: string) =>
    api
      .get<ApiEnvelope<{ users: AdminUser[] }>>("/users/", {
        params: { page: 1, limit: 100 },
      })
      .then(
        ({ data }) =>
          data.data.users.find((user) => user.id === userId) ?? null,
      ),

  deleteUser: (userId: string) =>
    api.delete(`/users/${encodeURIComponent(userId)}`),

  updateUserRole: (userId: string, role: "USER" | "VENDOR") =>
    api
      .patch(`/users/${encodeURIComponent(userId)}`, { role })
      .then(({ data }) => data),

  setUserSuspended: (userId: string, isSuspended: boolean) =>
    api.patch(`/users/${encodeURIComponent(userId)}`, { isSuspended }),

  updateUser: (
    userId: string,
    updates: Pick<AdminUser, "fullName" | "phone" | "location">,
  ) =>
    api
      .patch<ApiEnvelope<{ user: AdminUser }>>(
        `/users/${encodeURIComponent(userId)}`,
        updates,
      )
      .then(({ data }) => data.data.user),

  getUserStats: () =>
    // No aggregate breakdown is documented yet. Count every page, not just
    // the first 100 accounts. Any failed page rejects the entire calculation.
    getAllUsers().then((allUsers) => {
      const users = [
        ...new Map(allUsers.map((user) => [user.id, user])).values(),
      ];
      const isSuspended = (user: AdminUser) =>
        user.isSuspended === true ||
        user.status?.trim().toUpperCase() === "SUSPENDED";

      return {
        total: users.length,
        verified: users.filter((user) => user.isVerified).length,
        pending: users.filter((user) => !user.isVerified).length,
        suspended: users.filter(isSuspended).length,
        active: users.filter((user) => user.isVerified && !isSuspended(user))
          .length,
      } satisfies AdminUserStats;
    }),

  getKycRequests: async (
    page = 1,
    limit = 20,
    filters: AdminKycFilters = {},
  ) => {
    const [{ data: pendingData }, { data: usersData }] = await Promise.all([
      api.get<unknown>("/nin/pending", { params: { page: 1, limit: 1000 } }),
      api.get<ApiEnvelope<{ users: AdminUser[] }>>("/users/", {
        params: { page: 1, limit: 1000 },
      }),
    ]);
    const pending = unwrapKycRequests(pendingData).requests.filter(
      (request) => request.role.toUpperCase() === "VENDOR",
    );
    const historical = usersData.data.users
      .map(userToKycRequest)
      .filter((item): item is AdminKycRequest => Boolean(item));
    const records = new Map(historical.map((item) => [item.userId, item]));

    // The NIN queue is authoritative for pending documents and submission data.
    pending.forEach((item) => records.set(item.userId, item));
    const requests = [...records.values()]
      .filter((request) => matchesKycFilters(request, filters))
      .sort(
        (first, second) =>
          new Date(second.submittedAt).getTime() -
          new Date(first.submittedAt).getTime(),
      );
    const total = requests.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;

    return {
      requests: requests.slice(start, start + limit),
      pagination: { page, limit, total, pages },
    };
  },

  /**
   * Lightweight pending-only queue for dashboard previews. Unlike the full
   * KYC table, this does not download the complete user history.
   */
  getPendingKycRequests: async (limit = 3) => {
    const { data } = await api.get<unknown>("/nin/pending", {
      params: { page: 1, limit },
    });

    return unwrapKycRequests(data)
      .requests.filter((request) => request.role.toUpperCase() === "VENDOR")
      .sort(
        (first, second) =>
          new Date(second.submittedAt).getTime() -
          new Date(first.submittedAt).getTime(),
      )
      .slice(0, limit);
  },

  getKycRequestById: async (requestId: string) => {
    const data = await adminService.getKycRequests(1, 1000);
    return (
      data.requests.find(
        (request) => request.id === requestId || request.userId === requestId,
      ) ?? null
    );
  },

  getKycStats: async () => {
    let response: unknown = {};

    try {
      response = (await api.get<unknown>("/admin/nin-stats")).data;
      const pending = nestedNumber(response, ["pending", "pendingCount"]);
      const rejected = nestedNumber(response, [
        "rejected",
        "rejectedCount",
        "flagged",
        "flaggedCount",
      ]);
      const verified = nestedNumber(response, [
        "verified",
        "verifiedCount",
        "approved",
        "approvedCount",
      ]);

      // Prefer the dedicated aggregate endpoint. The old fallback requires
      // downloading the complete KYC and user collections and is only needed
      // for older backend responses that do not expose the core counts.
      if (
        pending !== undefined &&
        rejected !== undefined &&
        verified !== undefined
      ) {
        return {
          pending,
          rejected,
          verified,
          verifiedToday:
            nestedNumber(response, [
              "verifiedToday",
              "approvedToday",
              "todayVerified",
            ]) ?? 0,
          averageProcessingHours:
            nestedNumber(response, [
              "averageProcessingHours",
              "avgProcessingHours",
              "avgProcessingTime",
              "averageProcessingTime",
              "processingTimeHours",
            ]) ?? 0,
        } satisfies AdminKycStats;
      }
    } catch {
      // Fall back to deriving the overview from the request collection.
    }

    const requests = (await adminService.getKycRequests(1, 1000)).requests;
    const today = new Date();
    const isToday = (date: string) => {
      const value = new Date(date);
      return (
        value.getFullYear() === today.getFullYear() &&
        value.getMonth() === today.getMonth() &&
        value.getDate() === today.getDate()
      );
    };
    const derivedPending = requests.filter(
      (request) => request.status === "PENDING",
    ).length;
    const derivedRejected = requests.filter(
      (request) => request.status === "REJECTED",
    ).length;
    const derivedVerified = requests.filter(
      (request) => request.status === "VERIFIED",
    ).length;
    const derivedVerifiedToday = requests.filter(
      (request) =>
        request.status === "VERIFIED" && isToday(request.submittedAt),
    ).length;
    return {
      pending: derivedPending,
      rejected: derivedRejected,
      verified: derivedVerified,
      verifiedToday: derivedVerifiedToday,
      averageProcessingHours:
        nestedNumber(response, [
          "averageProcessingHours",
          "avgProcessingHours",
          "avgProcessingTime",
          "averageProcessingTime",
          "processingTimeHours",
        ]) ?? 0,
    } satisfies AdminKycStats;
  },

  reviewKyc: (
    userId: string,
    status: "VERIFIED" | "REJECTED",
    rejectionReason?: string,
  ) => api.patch(`/nin/${userId}/verify`, { status, rejectionReason }),

  getPropertyManagement: (params: AdminPropertyManagementParams) =>
    getPropertyManagementPage(params),

  getPropertyManagementByLatestUpdate: async ({
    page = 1,
    limit = 10,
    status,
  }: AdminPropertyManagementParams) => {
    // The backend currently paginates by createdAt. Load every matching page
    // before sorting so an older property edited today can move to page one.
    const batchSize = 250;
    const first = await getPropertyManagementPage({
      page: 1,
      limit: batchSize,
      status,
    });
    const remaining = await Promise.all(
      Array.from(
        { length: Math.max(0, first.pagination.pages - 1) },
        (_, index) =>
          getPropertyManagementPage({
            page: index + 2,
            limit: batchSize,
            status,
          }),
      ),
    );
    const properties = [first, ...remaining]
      .flatMap((result) => result.properties)
      .sort((firstProperty, secondProperty) => {
        const activityDifference =
          adminPropertyQueueActivityTime(secondProperty) -
          adminPropertyQueueActivityTime(firstProperty);
        if (activityDifference !== 0) return activityDifference;

        return secondProperty.id.localeCompare(firstProperty.id);
      });
    const total = properties.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(Math.max(1, page), pages);
    const start = (currentPage - 1) * limit;

    return {
      ...first,
      properties: properties.slice(start, start + limit),
      pagination: { page: currentPage, limit, total, pages },
    } satisfies AdminPropertyManagementData;
  },

  approveProperty: (propertyId: string) =>
    api.patch(`/properties/${propertyId}/review`, { status: "accept" }),

  rejectProperty: (propertyId: string, rejectionReason: string) =>
    api.patch(`/properties/${propertyId}/review`, {
      status: "reject",
      rejectionReason,
    }),
};
