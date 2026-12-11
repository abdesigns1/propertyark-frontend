import axios from "axios";
import { api } from "@/services/axios";
import {
  getStoredBuyerBookings,
  replaceStoredBuyerBookings,
} from "@/features/dashboard/lib/buyer-shortlet-booking-store";

type UnknownRecord = Record<string, unknown>;

export type ShortletBookingStatus =
  "PENDING" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED";

export interface ShortletBooking {
  id: string;
  guestName: string;
  guestInitials: string;
  guestAvatarUrl?: string;
  completedStays?: number;
  membership?: string;
  propertyId: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  amount: number;
  status: ShortletBookingStatus;
  checkInTime?: string;
  checkOutTime?: string;
  requestedAt?: string;
  userId?: string;
  guestEmail?: string;
  guestPhone?: string;
  adults?: number;
  children?: number;
  vendorId?: string;
  vendorName?: string;
  vendorEmail?: string;
  vendorPhone?: string;
  propertyImageUrl?: string;
  propertyLocation?: string;
  propertyType?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  transactionReference?: string;
}

export interface AdminShortletBookingsResult {
  bookings: ShortletBooking[];
  stats: {
    total: number;
    pending: number;
    upcoming: number;
    checkedIn: number;
    completed: number;
    cancelled: number;
  };
  pagination: { page: number; limit: number; total: number; pages: number };
}

export interface ShortletCalendarEvent {
  day: number;
  label: string;
  tone: "confirmed" | "occupied" | "pending" | "blocked";
}

export interface ShortletActivity {
  id: string;
  time: string;
  type: string;
  title: string;
  detail: string;
  tone: "primary" | "destructive" | "success";
}

export interface ShortletDashboardData {
  stats: {
    upcomingBookings: number;
    weeklyBookingChange: number;
    pendingRequests: number;
    activeGuests: number;
    completedBookings: number;
    revenue: number;
    revenueGrowth: number;
  };
  bookings: ShortletBooking[];
  properties: Array<{ id: string; name: string }>;
  pricing: {
    propertyId: string;
    weekdayRate: number;
    weekendRate: number;
  };
  calendar: ShortletCalendarEvent[];
  activities: ShortletActivity[];
}

export interface BuyerShortletBookingsResult {
  bookings: ShortletBooking[];
  stats: {
    total: number;
    pending: number;
    confirmed: number;
    checkedIn: number;
    completed: number;
    cancelled: number;
  };
}

export type ShortletBookingAction =
  "approve" | "check-in" | "check-out" | "cancel";
export type ShortletPaymentMethod = "CASH" | "TRANSFER";

export interface CreateShortletBookingInput {
  propertyId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  adult: number;
  child: number;
  checkInDate: string;
  checkOutDate: string;
  paymentMethod: ShortletPaymentMethod;
}

export interface CreateShortletBookingContext {
  propertyName: string;
  propertyImageUrl?: string;
  propertyLocation?: string;
  vendorId?: string;
  vendorName?: string;
  amount: number;
}

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === "object" ? (value as UnknownRecord) : {};
}

function unwrap(value: unknown): UnknownRecord {
  const root = asRecord(value);
  const data = asRecord(root.data);
  return Object.keys(data).length ? data : root;
}

function stringFrom(source: UnknownRecord, keys: string[]) {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function numberFrom(source: UnknownRecord, keys: string[]) {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (
      typeof value === "string" &&
      value.trim() &&
      !Number.isNaN(Number(value))
    ) {
      return Number(value);
    }
  }
  return 0;
}

function findBookings(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const bookingKeys = [
    "data",
    "bookings",
    "allBookings",
    "shortletBookings",
    "bookingRequests",
    "reservations",
    "recentBookings",
    "vendorBookings",
    "items",
    "records",
    "results",
  ];
  const queue: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  const visited = new Set<unknown>();

  while (queue.length) {
    const current = queue.shift();
    if (!current || current.depth > 4 || visited.has(current.value)) continue;
    visited.add(current.value);
    const source = asRecord(current.value);

    for (const key of bookingKeys) {
      if (Array.isArray(source[key])) return source[key];
    }

    for (const nested of Object.values(source)) {
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        queue.push({ value: nested, depth: current.depth + 1 });
      }
    }
  }
  return [];
}

function normalizeStatus(value: unknown): ShortletBookingStatus {
  const status = typeof value === "string" ? value.toUpperCase() : "PENDING";
  if (["APPROVED", "ACCEPTED", "CONFIRMED", "PAID"].includes(status)) {
    return "CONFIRMED";
  }
  if (["CHECKED_IN", "CHECKED-IN", "ACTIVE"].includes(status)) {
    return "CHECKED_IN";
  }
  if (["CHECKED_OUT", "CHECKED-OUT", "COMPLETED"].includes(status)) {
    return "COMPLETED";
  }
  if (["CANCELLED", "CANCELED", "REJECTED", "DECLINED"].includes(status)) {
    return "CANCELLED";
  }
  return "PENDING";
}

function calculateNights(checkIn: string, checkOut: string) {
  const start = new Date(checkIn).getTime();
  const end = new Date(checkOut).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return 0;
  return Math.ceil((end - start) / 86_400_000);
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "GU"
  );
}

function normalizeBooking(value: unknown, index: number): ShortletBooking {
  const booking = asRecord(value);
  const guest = asRecord(
    booking.guest ??
      booking.user ??
      booking.customer ??
      booking.bookedBy ??
      booking.buyer ??
      booking.guestDetails ??
      booking.userDetails,
  );
  const property = asRecord(booking.property ?? booking.shortlet);
  const vendor = asRecord(
    booking.vendor ?? booking.host ?? property.vendor ?? property.owner,
  );
  const media = Array.isArray(property.media)
    ? property.media.map(asRecord)
    : [];
  const firstName =
    stringFrom(booking, ["firstName", "guestFirstName"]) ??
    stringFrom(guest, ["firstName"]);
  const lastName =
    stringFrom(booking, ["lastName", "guestLastName"]) ??
    stringFrom(guest, ["lastName"]);
  const guestName =
    stringFrom(booking, ["guestName", "customerName", "name"]) ??
    stringFrom(guest, ["fullName", "name"]) ??
    [firstName, lastName].filter(Boolean).join(" ") ??
    "PropertyArk guest";
  const checkIn =
    stringFrom(booking, ["checkInDate", "checkIn", "startDate", "fromDate"]) ??
    new Date(0).toISOString();
  const checkOut =
    stringFrom(booking, ["checkOutDate", "checkOut", "endDate", "toDate"]) ??
    checkIn;

  return {
    id:
      stringFrom(booking, ["id", "_id", "bookingId", "reference"]) ??
      `booking-${index}`,
    guestName: guestName || "PropertyArk guest",
    guestInitials: initials(guestName),
    guestAvatarUrl:
      stringFrom(booking, ["guestAvatarUrl", "avatarUrl"]) ??
      stringFrom(guest, ["avatar", "avatarUrl", "profilePicture"]) ??
      undefined,
    completedStays: numberFrom(guest, ["completedStays", "stays"]),
    membership:
      stringFrom(booking, ["membership"]) ??
      stringFrom(guest, ["membership", "membershipTier"]) ??
      undefined,
    propertyId:
      stringFrom(booking, ["propertyId", "shortletId"]) ??
      stringFrom(property, ["id", "_id"]) ??
      "unknown-property",
    propertyName:
      stringFrom(booking, ["propertyName", "propertyTitle", "shortletName"]) ??
      stringFrom(property, ["name", "title"]) ??
      "Shortlet property",
    checkIn,
    checkOut,
    nights:
      numberFrom(booking, ["nights", "numberOfNights", "duration"]) ||
      calculateNights(checkIn, checkOut),
    amount: numberFrom(booking, [
      "amount",
      "totalAmount",
      "totalPrice",
      "bookingAmount",
      "price",
    ]),
    status: normalizeStatus(booking.status),
    checkInTime:
      stringFrom(booking, ["checkInTime", "arrivalTime"]) ?? undefined,
    checkOutTime:
      stringFrom(booking, ["checkOutTime", "departureTime"]) ?? undefined,
    requestedAt:
      stringFrom(booking, ["createdAt", "requestedAt", "bookedAt"]) ??
      undefined,
    userId:
      stringFrom(booking, [
        "userId",
        "buyerId",
        "customerId",
        "bookedById",
        "createdById",
      ]) ??
      stringFrom(guest, ["id", "_id", "userId", "buyerId"]) ??
      undefined,
    guestEmail:
      stringFrom(booking, ["email", "guestEmail"]) ??
      stringFrom(guest, ["email"]) ??
      undefined,
    guestPhone:
      stringFrom(booking, ["phone", "guestPhone"]) ??
      stringFrom(guest, ["phone", "phoneNumber"]) ??
      undefined,
    adults: numberFrom(booking, ["adult", "adults", "adultGuests"]),
    children: numberFrom(booking, ["child", "children", "childGuests"]),
    vendorId:
      stringFrom(booking, ["vendorId", "hostId"]) ??
      stringFrom(vendor, ["id", "_id"]) ??
      undefined,
    vendorName:
      stringFrom(booking, ["vendorName", "hostName"]) ??
      stringFrom(vendor, ["fullName", "name", "businessName"]) ??
      undefined,
    vendorEmail:
      stringFrom(booking, ["vendorEmail"]) ??
      stringFrom(vendor, ["email"]) ??
      undefined,
    vendorPhone:
      stringFrom(booking, ["vendorPhone"]) ??
      stringFrom(vendor, ["phone", "phoneNumber"]) ??
      undefined,
    propertyImageUrl:
      stringFrom(booking, ["propertyImage", "propertyImageUrl"]) ??
      stringFrom(property, ["image", "imageUrl", "thumbnail"]) ??
      stringFrom(
        media.find((item) => item.isPrimary === true) ?? media[0] ?? {},
        ["url", "imageUrl"],
      ) ??
      undefined,
    propertyLocation:
      stringFrom(booking, ["propertyLocation", "location"]) ??
      ([stringFrom(property, ["address"]), stringFrom(property, ["city"])]
        .filter(Boolean)
        .join(", ") ||
        undefined),
    propertyType: stringFrom(property, ["type", "propertyType"]) ?? undefined,
    paymentStatus:
      stringFrom(booking, ["paymentStatus", "paymentState"]) ?? undefined,
    paymentMethod:
      stringFrom(booking, ["paymentMethod", "paymentProvider"]) ?? undefined,
    transactionReference:
      stringFrom(booking, [
        "transactionReference",
        "paymentReference",
        "reference",
      ]) ?? undefined,
  };
}

function normalizeDashboard(value: unknown): ShortletDashboardData {
  const source = unwrap(value);
  const statsSource = asRecord(
    source.stats ?? source.summary ?? source.bookingStats ?? source,
  );
  const bookings = findBookings(value).map(normalizeBooking);
  const count = (...statuses: ShortletBookingStatus[]) =>
    bookings.filter((booking) => statuses.includes(booking.status)).length;
  const propertyMap = new Map<string, string>();
  bookings.forEach((booking) => {
    if (booking.propertyId !== "unknown-property") {
      propertyMap.set(booking.propertyId, booking.propertyName);
    }
  });
  const properties = Array.from(propertyMap, ([id, name]) => ({ id, name }));
  const pricingSource = asRecord(source.pricing ?? source.rates);
  const firstPropertyId = properties[0]?.id ?? "";
  const recentBookings = [...bookings]
    .sort((first, second) => {
      const firstTime = new Date(first.requestedAt ?? first.checkIn).getTime();
      const secondTime = new Date(
        second.requestedAt ?? second.checkIn,
      ).getTime();
      return (
        (Number.isFinite(secondTime) ? secondTime : 0) -
        (Number.isFinite(firstTime) ? firstTime : 0)
      );
    })
    .slice(0, 5);

  return {
    stats: {
      upcomingBookings:
        numberFrom(statsSource, [
          "upcomingBookings",
          "upcoming",
          "approvedBookings",
          "confirmedBookings",
        ]) || count("CONFIRMED", "CHECKED_IN"),
      weeklyBookingChange: numberFrom(statsSource, [
        "weeklyBookingChange",
        "weeklyChange",
        "newThisWeek",
      ]),
      pendingRequests:
        numberFrom(statsSource, [
          "pendingRequests",
          "pendingBookings",
          "pending",
        ]) || count("PENDING"),
      activeGuests:
        numberFrom(statsSource, [
          "activeGuests",
          "checkedInGuests",
          "active",
        ]) || count("CHECKED_IN"),
      completedBookings:
        numberFrom(statsSource, [
          "completedBookings",
          "completed",
          "checkedOutBookings",
        ]) || count("COMPLETED"),
      revenue: numberFrom(statsSource, [
        "revenue",
        "totalRevenue",
        "bookingRevenue",
        "earnings",
      ]),
      revenueGrowth: numberFrom(statsSource, [
        "revenueGrowth",
        "revenueGrowthPercentage",
        "growth",
      ]),
    },
    bookings,
    properties,
    pricing: {
      propertyId: stringFrom(pricingSource, ["propertyId"]) ?? firstPropertyId,
      weekdayRate: numberFrom(pricingSource, [
        "weekdayRate",
        "baseRate",
        "nightlyRate",
      ]),
      weekendRate: numberFrom(pricingSource, ["weekendRate"]),
    },
    calendar: bookings.slice(0, 12).map((booking) => ({
      day: new Date(booking.checkIn).getUTCDate(),
      label: `${booking.status === "CHECKED_IN" ? "Occupied" : booking.status === "PENDING" ? "Pending" : "Confirmed"}: ${booking.propertyName}`,
      tone:
        booking.status === "CHECKED_IN"
          ? "occupied"
          : booking.status === "PENDING"
            ? "pending"
            : "confirmed",
    })),
    activities: recentBookings.map((booking) => ({
      id: `activity-${booking.id}`,
      time: booking.checkInTime ?? "—",
      type: booking.status.replaceAll("_", " "),
      title: booking.guestName,
      detail: booking.propertyName,
      tone:
        booking.status === "CANCELLED"
          ? "destructive"
          : booking.status === "CHECKED_IN"
            ? "success"
            : "primary",
    })),
  };
}

function normalizeBuyerBookings(value: unknown): BuyerShortletBookingsResult {
  const bookings = findBookings(value)
    .map(normalizeBooking)
    .sort((first, second) => {
      const firstTime = new Date(first.requestedAt ?? first.checkIn).getTime();
      const secondTime = new Date(
        second.requestedAt ?? second.checkIn,
      ).getTime();
      return (
        (Number.isFinite(secondTime) ? secondTime : 0) -
        (Number.isFinite(firstTime) ? firstTime : 0)
      );
    });
  const count = (...statuses: ShortletBookingStatus[]) =>
    bookings.filter((booking) => statuses.includes(booking.status)).length;

  return {
    bookings,
    stats: {
      total: bookings.length,
      pending: count("PENDING"),
      confirmed: count("CONFIRMED"),
      checkedIn: count("CHECKED_IN"),
      completed: count("COMPLETED"),
      cancelled: count("CANCELLED"),
    },
  };
}

function bookingFingerprint(booking: ShortletBooking) {
  return [
    booking.propertyId,
    booking.checkIn,
    booking.checkOut,
    booking.guestEmail?.toLowerCase() ?? "",
  ].join("|");
}

function mergeBuyerBookings(
  serverBookings: ShortletBooking[],
  storedBookings: ShortletBooking[],
) {
  const merged = new Map<string, ShortletBooking>();

  storedBookings.forEach((booking) =>
    merged.set(bookingFingerprint(booking), booking),
  );
  serverBookings.forEach((booking) =>
    merged.set(bookingFingerprint(booking), booking),
  );

  return [...merged.values()].sort((first, second) => {
    const firstTime = new Date(first.requestedAt ?? first.checkIn).getTime();
    const secondTime = new Date(second.requestedAt ?? second.checkIn).getTime();
    return (
      (Number.isFinite(secondTime) ? secondTime : 0) -
      (Number.isFinite(firstTime) ? firstTime : 0)
    );
  });
}

function buyerBookingsResult(bookings: ShortletBooking[]) {
  return normalizeBuyerBookings({ bookings });
}

function findCreatedBooking(value: unknown): UnknownRecord {
  const source = asRecord(value);
  for (const key of ["booking", "reservation", "data", "result"]) {
    const nested = source[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return findCreatedBooking(nested);
    }
  }
  return source;
}

export const shortletBookingService = {
  async getAdminBookings({
    page = 1,
    limit = 10,
  } = {}): Promise<AdminShortletBookingsResult> {
    // The backend scopes this shared endpoint from the bearer token: vendors
    // receive their own bookings, while admins receive bookings for every
    // vendor. Do not fan out by vendor or send a vendorId from the frontend.
    const { data } = await api.get<unknown>("/shortlet-bookings/vendor-stats");
    const records = new Map<string, ShortletBooking>();
    findBookings(data)
      .map(normalizeBooking)
      .forEach((booking) => records.set(booking.id, booking));
    const all = [...records.values()].sort(
      (first, second) =>
        new Date(second.requestedAt ?? second.checkIn).getTime() -
        new Date(first.requestedAt ?? first.checkIn).getTime(),
    );
    const count = (...statuses: ShortletBookingStatus[]) =>
      all.filter((booking) => statuses.includes(booking.status)).length;
    return {
      bookings: all.slice((page - 1) * limit, page * limit),
      stats: {
        total: all.length,
        pending: count("PENDING"),
        upcoming: count("CONFIRMED"),
        checkedIn: count("CHECKED_IN"),
        completed: count("COMPLETED"),
        cancelled: count("CANCELLED"),
      },
      pagination: {
        page,
        limit,
        total: all.length,
        pages: Math.max(1, Math.ceil(all.length / limit)),
      },
    };
  },
  async getAdminBooking(bookingId: string) {
    const result = await this.getAdminBookings({ page: 1, limit: 1000 });
    return result.bookings.find((booking) => booking.id === bookingId) ?? null;
  },
  async create(
    input: CreateShortletBookingInput,
    context: CreateShortletBookingContext,
  ): Promise<ShortletBooking> {
    const { data } = await api.post("/shortlet-bookings", input);
    const created = findCreatedBooking(data);

    return normalizeBooking(
      {
        ...input,
        ...created,
        id:
          stringFrom(created, ["id", "_id", "bookingId", "reference"]) ??
          `local-${Date.now()}`,
        propertyId:
          stringFrom(created, ["propertyId", "shortletId"]) ?? input.propertyId,
        userId:
          stringFrom(created, ["userId", "buyerId", "bookedById"]) ??
          input.userId,
        propertyName:
          stringFrom(created, [
            "propertyName",
            "propertyTitle",
            "shortletName",
          ]) ?? context.propertyName,
        propertyImageUrl:
          stringFrom(created, ["propertyImage", "propertyImageUrl"]) ??
          context.propertyImageUrl,
        propertyLocation:
          stringFrom(created, ["propertyLocation", "location"]) ??
          context.propertyLocation,
        vendorId:
          stringFrom(created, ["vendorId", "hostId"]) ?? context.vendorId,
        vendorName:
          stringFrom(created, ["vendorName", "hostName"]) ?? context.vendorName,
        amount:
          numberFrom(created, [
            "amount",
            "totalAmount",
            "totalPrice",
            "bookingAmount",
            "price",
          ]) || context.amount,
        status: stringFrom(created, ["status"]) ?? "PENDING",
        createdAt:
          stringFrom(created, ["createdAt", "requestedAt", "bookedAt"]) ??
          new Date().toISOString(),
      },
      0,
    );
  },
  async getBuyerBookings(
    accountKey: string,
  ): Promise<BuyerShortletBookingsResult> {
    const storedBookings = getStoredBuyerBookings(accountKey);

    try {
      // When available, this route supplies authoritative vendor status
      // changes for the current bearer-token user.
      const { data } = await api.get<unknown>("/shortlet-bookings/my");
      const serverBookings = normalizeBuyerBookings(data).bookings;
      const bookings = mergeBuyerBookings(serverBookings, storedBookings);
      replaceStoredBuyerBookings(accountKey, bookings);
      return buyerBookingsResult(bookings);
    } catch (error) {
      // The current API collection only exposes booking creation for buyers.
      // Keep successful submissions visible until the scoped history endpoint
      // is deployed by the backend.
      if (
        axios.isAxiosError(error) &&
        [404, 405].includes(error.response?.status ?? 0)
      ) {
        return buyerBookingsResult(storedBookings);
      }
      throw error;
    }
  },
  async getDashboard() {
    const { data } = await api.get("/shortlet-bookings/vendor-stats");
    return normalizeDashboard(data);
  },
  async updateStatus({
    bookingId,
    action,
  }: {
    bookingId: string;
    action: ShortletBookingAction;
  }) {
    const { data } = await api.patch(
      `/shortlet-bookings/${encodeURIComponent(bookingId)}/${action}`,
    );
    return data;
  },
};
