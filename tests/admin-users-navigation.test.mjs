import assert from "node:assert/strict";
import test from "node:test";
import {
  getUsersListQuery,
  getUsersListState,
} from "../src/features/admin/lib/users-navigation.ts";

test("profile navigation preserves page, filters and search", () => {
  const state = {
    page: 3,
    role: "vendor",
    verification: "pending",
    kyc: "KYC Rejected",
    search: "A & B",
    stat: "active",
  };
  const query = getUsersListQuery(state);
  assert.deepEqual(
    getUsersListState(Object.fromEntries(new URLSearchParams(query))),
    state,
  );
});

test("direct profile visits return to the default users list", () => {
  assert.equal(getUsersListQuery(getUsersListState({})), "");
});

test("invalid page parameters safely default to page one", () => {
  for (const page of ["0", "-1", "NaN", "2.5", "Infinity", ["3", "4"]]) {
    assert.equal(getUsersListState({ page }).page, 1);
  }
});
