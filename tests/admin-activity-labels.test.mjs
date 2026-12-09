import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(new URL("../src/services/activity.service.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function service(rows) {
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      assert.equal(name, "@/services/axios");
      return { api: { get: async () => ({ data: { data: {
        activities: rows,
        pagination: { page: 1, limit: 20, total: rows.length, pages: 1 },
      } } }) } };
    },
  });
  return exports.activityService;
}

const row = (action, entityType = "GENERAL") => ({
  id: action, action, entityType, entityId: "stats",
  createdAt: "2026-12-09T08:00:00Z", user: { id: "actor-1", fullName: "Alex" },
});

test("dashboard reads are labelled as requests, not completed actions", async () => {
  const rows = [row("VIEW_NIN_STATS", "NIN"), row("VIEW_BOOKING_STATS", "BOOKING"),
    row("VIEW_USER_INQUIRIES", "INQUIRY"), row("VIEW_PAYMENT_STATS", "PAYMENT")];
  const result = await service(rows).getAll();
  assert.equal(result.activities.length, rows.length);
  assert.equal(result.pagination.total, rows.length);
  for (const activity of result.activities) {
    assert.match(activity.title, /data requested \(may be automatic\)/);
    assert.doesNotMatch(activity.title, /submitted|booked|made a payment|created a shortlet/);
    assert.equal(activity.actor.id, "actor-1");
  }
});

test("exact backend actions distinguish submission, approval, rejection and initiation", async () => {
  const expected = {
    UPLOAD_NIN: "Alex submitted KYC verification",
    VERIFY_VENDOR_NIN: "Alex approved vendor KYC",
    REJECT_VENDOR_NIN: "Alex rejected vendor KYC",
    CREATE_SHORTLET_BOOKING: "Alex created a shortlet booking request",
    CANCEL_BOOKING: "Alex cancelled a booking",
    INITIALIZE_CREDIT_PURCHASE: "Alex initiated a credit purchase",
  };
  const result = await service(Object.keys(expected).map(action => row(action))).getAll();
  for (const activity of result.activities) assert.equal(activity.title, expected[activity.action]);
});

test("unknown actions do not inherit a successful outcome from their category", async () => {
  const result = await service([row("UNKNOWN_EVENT", "PAYMENT"), row("RETRY_CHECK", "KYC")]).getAll();
  assert.equal(result.activities[0].title, "Alex: Unknown Event");
  assert.equal(result.activities[1].title, "Alex: Retry Check");
});
