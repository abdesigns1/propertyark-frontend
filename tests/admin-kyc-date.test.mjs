import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/services/admin.service.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;

test("KYC history ignores unrelated user updates when ordering verified vendors", async () => {
  const users = [
    {
      id: "old-vendor",
      fullName: "Old vendor",
      email: "old@example.com",
      role: "VENDOR",
      ninVerificationStatus: "VERIFIED",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-12-22T18:00:00.000Z",
    },
    {
      id: "new-vendor",
      fullName: "New vendor",
      email: "new@example.com",
      role: "VENDOR",
      ninVerificationStatus: "VERIFIED",
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-02T00:00:00.000Z",
    },
    {
      id: "recently-verified",
      fullName: "Recently verified",
      email: "recent@example.com",
      role: "VENDOR",
      ninVerificationStatus: "VERIFIED",
      ninVerifiedAt: "2026-12-21T00:00:00.000Z",
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-12-21T00:00:00.000Z",
    },
  ];
  const api = {
    get: async (url, options) => {
      if (url === "/nin/pending") {
        return { data: { data: { vendors: [] } } };
      }
      if (url === "/activity/") {
        return {
          data: {
            data: {
              activities:
                options.params.action === "VERIFY_VENDOR_NIN"
                  ? [
                      {
                        entityId: "old-vendor",
                        timeline: "2026-01-02T00:00:00.000Z",
                      },
                    ]
                  : [],
            },
          },
        };
      }
      assert.equal(url, "/users/");
      return { data: { data: { users } } };
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "@/lib/property-media-security") {
        return { trustedUploadProxyUrl: (url) => url };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const { requests } = await exports.adminService.getKycRequests(1, 20, {
    status: "VERIFIED",
  });
  assert.equal(
    requests.map((request) => request.id).join(","),
    "recently-verified,old-vendor,new-vendor",
  );
  assert.equal(requests[1].submittedAt, "2026-01-02T00:00:00.000Z");
  assert.equal(requests[0].hasKycActivityDate, true);
  assert.equal(requests[1].hasKycActivityDate, true);
  assert.equal(requests[2].dateIsAccountCreation, true);
});

test("average KYC processing time uses upload-to-decision activity, not a missing statistic's zero", async () => {
  const events = {
    UPLOAD_NIN: [
      { entityId: "vendor-1", timeline: "2026-12-20T09:00:00.000Z" },
      { entityId: "vendor-2", timeline: "2026-12-20T10:00:00.000Z" },
    ],
    VERIFY_VENDOR_NIN: [
      { entityId: "vendor-1", timeline: "2026-12-20T11:00:00.000Z" },
    ],
    REJECT_VENDOR_NIN: [
      { entityId: "vendor-2", timeline: "2026-12-20T14:00:00.000Z" },
    ],
  };
  const api = {
    get: async (url, options) => {
      if (url === "/admin/nin-stats") {
        return {
          data: { data: { stats: { pending: 1, verified: 1, rejected: 1 } } },
        };
      }
      assert.equal(url, "/activity/");
      return {
        data: {
          data: {
            activities: events[options.params.action],
            pagination: { pages: 1 },
          },
        },
      };
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "@/lib/property-media-security") {
        return { trustedUploadProxyUrl: (url) => url };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const stats = await exports.adminService.getKycStats();
  assert.equal(stats.averageProcessingHours, 3);

  events.UPLOAD_NIN = [];
  const withoutHistory = await exports.adminService.getKycStats();
  assert.equal(withoutHistory.averageProcessingHours, null);
});

test("processing time changes with the decision period", async () => {
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ["2026-12-22T12:00:00.000Z"]));
    }
    static now() {
      return new Date("2026-12-22T12:00:00.000Z").getTime();
    }
  }
  const events = {
    UPLOAD_NIN: [
      { entityId: "today", timeline: "2026-12-22T08:00:00.000Z" },
      { entityId: "week", timeline: "2026-12-21T08:00:00.000Z" },
      { entityId: "month", timeline: "2026-12-10T08:00:00.000Z" },
      { entityId: "older", timeline: "2026-11-15T08:00:00.000Z" },
    ],
    VERIFY_VENDOR_NIN: [
      { entityId: "today", timeline: "2026-12-22T10:00:00.000Z" },
      { entityId: "month", timeline: "2026-12-10T14:00:00.000Z" },
      { entityId: "older", timeline: "2026-12-22T11:00:00.000Z" },
    ],
    REJECT_VENDOR_NIN: [
      { entityId: "week", timeline: "2026-12-21T12:00:00.000Z" },
      { entityId: "older", timeline: "2026-11-15T16:00:00.000Z" },
    ],
  };
  const api = {
    get: async (url, options) => {
      assert.equal(url, "/activity/");
      const { action, startDate } = options.params;
      return {
        data: {
          data: {
            activities: events[action].filter(
              (event) => !startDate || event.timeline >= startDate,
            ),
            pagination: { pages: 1 },
          },
        },
      };
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    Date: FixedDate,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "@/lib/property-media-security") {
        return { trustedUploadProxyUrl: (url) => url };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  assert.equal(
    (await exports.adminService.getKycProcessingTime("TODAY")).averageHours,
    2,
  );
  assert.equal(
    (await exports.adminService.getKycProcessingTime("WEEK")).averageHours,
    3,
  );
  assert.equal(
    (await exports.adminService.getKycProcessingTime("MONTH")).averageHours,
    4,
  );
  assert.equal(
    (await exports.adminService.getKycProcessingTime("ALL")).averageHours,
    5,
  );
});

test("processing time reports decisions that have no matching upload", async () => {
  const api = {
    get: async (url, options) => {
      assert.equal(url, "/activity/");
      return {
        data: {
          data: {
            activities:
              options.params.action === "VERIFY_VENDOR_NIN"
                ? [{ entityId: "vendor-1", timeline: new Date().toISOString() }]
                : [],
            pagination: { pages: 1 },
          },
        },
      };
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "@/lib/property-media-security") {
        return { trustedUploadProxyUrl: (url) => url };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const result = await exports.adminService.getKycProcessingTime("TODAY");
  assert.equal(result.averageHours, null);
  assert.equal(result.decisionsInPeriod, 1);
  assert.equal(result.measuredReviews, 0);
});
