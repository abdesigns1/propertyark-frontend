import assert from "node:assert/strict";
import test from "node:test";
import { getPropertyListedAt } from "../src/features/properties/utils/property-listing-date.ts";

const createdAt = "2026-10-09T09:00:00.000Z";
const approvedAt = "2026-10-10T10:30:00.000Z";
const updatedAt = "2026-12-04T23:14:00.000Z";

test("publication metadata takes precedence over creation and later updates", () => {
  assert.equal(
    getPropertyListedAt({ createdAt, approvedAt, updatedAt }),
    approvedAt,
  );
  assert.equal(
    getPropertyListedAt({ listedAt: createdAt, approvedAt }),
    createdAt,
  );
  assert.equal(
    getPropertyListedAt({ publishedAt: createdAt, approvedAt }),
    createdAt,
  );
});

test("legacy approved listings retain their original date after updates", () => {
  for (const listingStatus of [
    "ACTIVE",
    "APPROVED",
    "VERIFIED",
    "ACCEPTED",
    "PUBLISHED",
  ]) {
    assert.equal(
      getPropertyListedAt({ listingStatus, createdAt, updatedAt }),
      createdAt,
    );
    assert.equal(getPropertyListedAt({ listingStatus, updatedAt }), null);
  }
});

test("pending or rejected properties are not assigned a public listing date", () => {
  for (const listingStatus of ["PENDING", "REJECTED", "DRAFT"]) {
    assert.equal(
      getPropertyListedAt({ listingStatus, createdAt, updatedAt }),
      null,
    );
  }
});

test("invalid dates do not hide valid publication metadata", () => {
  assert.equal(
    getPropertyListedAt({ listedAt: "", publishedAt: "invalid", approvedAt }),
    approvedAt,
  );
  assert.equal(
    getPropertyListedAt({
      listingStatus: "ACTIVE",
      createdAt: "invalid",
      updatedAt,
    }),
    null,
  );
  assert.equal(getPropertyListedAt({}), null);
});
