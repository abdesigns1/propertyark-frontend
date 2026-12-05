export interface PropertyListingDateSource {
  listingStatus?: string | null;
  approvalStatus?: string | null;
  reviewStatus?: string | null;
  listedAt?: string | null;
  publishedAt?: string | null;
  approvedAt?: string | null;
  updatedAt?: string | null;
  createdAt?: string | null;
}

function validDate(value?: string | null) {
  return value?.trim() && Number.isFinite(Date.parse(value)) ? value : null;
}

/** Prefer publication metadata. Legacy active listings use their original
 * creation date, never updatedAt: edits and views are not publication events.
 * The creation fallback does not claim to be the exact approval time. */
export function getPropertyListedAt(property: PropertyListingDateSource) {
  const explicitDate = [
    property.listedAt,
    property.publishedAt,
    property.approvedAt,
  ]
    .map(validDate)
    .find(Boolean);
  if (explicitDate) return explicitDate;

  const status = String(
    property.listingStatus ??
      property.approvalStatus ??
      property.reviewStatus ??
      "",
  )
    .trim()
    .toUpperCase();
  if (
    ["ACTIVE", "APPROVED", "VERIFIED", "ACCEPTED", "PUBLISHED"].includes(status)
  ) {
    return validDate(property.createdAt);
  }

  return null;
}
