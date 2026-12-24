import assert from "node:assert/strict";
import test from "node:test";
import {
  getVerificationLabel,
  getVendorKycLabel,
  matchesVerificationFilter,
  matchesUserStatFilter,
} from "../src/features/admin/lib/user-display.ts";

test("rejected vendor KYC overrides general account verification", () => {
  for (const isVerified of [true, false]) {
    assert.equal(
      getVerificationLabel({
        role: "VENDOR",
        isVerified,
        ninVerificationStatus: "REJECTED",
      }),
      "KYC Rejected",
    );
  }
});

test("stat card lists use the same overlapping account counts as the cards", () => {
  const verifiedSuspended = {
    role: "USER",
    isVerified: true,
    isSuspended: true,
  };
  const pendingSuspended = {
    role: "USER",
    isVerified: false,
    isSuspended: true,
  };
  const active = { role: "USER", isVerified: true, isSuspended: false };

  assert.equal(matchesUserStatFilter(verifiedSuspended, "verified"), true);
  assert.equal(matchesUserStatFilter(verifiedSuspended, "active"), false);
  assert.equal(matchesUserStatFilter(pendingSuspended, "pending"), true);
  assert.equal(matchesUserStatFilter(pendingSuspended, "suspended"), true);
  assert.equal(matchesUserStatFilter(active, "active"), true);
});

test("vendor KYC labels normalize casing and whitespace", () => {
  for (const [status, expected] of [
    [" pending ", "KYC Pending"],
    [" rejected ", "KYC Rejected"],
    ["verified", "Verified"],
    ["APPROVED", "Verified"],
    [undefined, "KYC Not Verified"],
    ["", "KYC Not Verified"],
    ["UNKNOWN", "KYC Not Verified"],
  ]) {
    assert.equal(
      getVerificationLabel({
        role: " vendor ",
        isVerified: true,
        ninVerificationStatus: status,
      }),
      expected,
    );
  }
});

test("non-vendors retain account verification rather than KYC labels", () => {
  for (const role of ["USER", "STAFF", "ADMIN"]) {
    assert.equal(
      getVerificationLabel({
        role,
        isVerified: true,
        ninVerificationStatus: "REJECTED",
      }),
      "Verified",
    );
    assert.equal(
      getVerificationLabel({
        role,
        isVerified: false,
        ninVerificationStatus: "VERIFIED",
      }),
      "Unverified",
    );
  }
});

test("suspension takes display priority while vendor KYC remains available", () => {
  const vendor = {
    role: "VENDOR",
    isVerified: true,
    isSuspended: true,
    ninVerificationStatus: "REJECTED",
  };
  assert.equal(getVerificationLabel(vendor), "Account Suspended");
  assert.equal(getVendorKycLabel(vendor), "KYC Rejected");
  assert.equal(
    getVerificationLabel({ ...vendor, isSuspended: false }),
    "KYC Rejected",
  );
  assert.equal(
    getVerificationLabel({
      role: "USER",
      isVerified: true,
      status: " suspended ",
    }),
    "Account Suspended",
  );
});

test("email verification and suspension filters stay independent", () => {
  const active = { role: "USER", isVerified: true, isSuspended: false };
  const pending = { role: "USER", isVerified: false, isSuspended: false };
  const suspended = { role: "USER", isVerified: true, isSuspended: true };

  assert.equal(matchesVerificationFilter(suspended, "suspended"), true);
  assert.equal(matchesVerificationFilter(active, "suspended"), false);
  assert.equal(matchesVerificationFilter(suspended, "verified"), true);
  assert.equal(matchesVerificationFilter(active, "verified"), true);
  assert.equal(matchesVerificationFilter(pending, "pending"), true);
  assert.equal(
    matchesVerificationFilter({ ...pending, isSuspended: true }, "pending"),
    true,
  );
  assert.equal(matchesVerificationFilter(suspended, "all"), true);
});
