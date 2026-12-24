import type { AdminUser } from "@/services/admin.service";

export function isUserSuspended(user: AdminUser) {
  return (
    user.isSuspended === true ||
    user.status?.trim().toUpperCase() === "SUSPENDED"
  );
}

export function getUserInitials(fullName: string) {
  return fullName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function formatAdminDate(value?: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function formatAdminLastActive(value?: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function getVerificationLabel(user: AdminUser) {
  if (isUserSuspended(user)) return "Account Suspended";

  return user.role.trim().toUpperCase() === "VENDOR"
    ? getVendorKycLabel(user)
    : user.isVerified
      ? "Verified"
      : "Unverified";
}

export function matchesVerificationFilter(user: AdminUser, filter: string) {
  if (filter === "all") return true;
  if (filter === "suspended") return isUserSuspended(user);
  if (filter === "verified") return user.isVerified;
  if (filter === "pending") return !user.isVerified;
  return false;
}

export type UserStatFilter =
  "all" | "total" | "verified" | "pending" | "suspended" | "active";

export function matchesUserStatFilter(user: AdminUser, filter: UserStatFilter) {
  switch (filter) {
    case "verified":
      return user.isVerified;
    case "pending":
      return !user.isVerified;
    case "suspended":
      return isUserSuspended(user);
    case "active":
      return user.isVerified && !isUserSuspended(user);
    default:
      return true;
  }
}

export function getVendorKycLabel(user: AdminUser) {
  // Account verification is separate from a vendor's identity review.
  // Never infer KYC approval from the general isVerified account flag.
  switch (user.ninVerificationStatus?.trim().toUpperCase()) {
    case "VERIFIED":
    case "APPROVED":
      return "Verified";
    case "REJECTED":
      return "KYC Rejected";
    case "PENDING":
      return "KYC Pending";
    default:
      return "KYC Not Verified";
  }
}
