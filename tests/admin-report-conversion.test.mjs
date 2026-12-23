import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/services/admin-reports.service.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;

function serviceWith(api) {
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "@/services/admin.service") return { adminService: {} };
      if (name === "@/services/activity.service")
        return { activityService: {} };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return exports.adminReportsService;
}

test("all-time inquiry conversion uses the backend aggregate", async () => {
  const service = serviceWith({
    get: async (url) => {
      assert.equal(url, "/inquiries/admin/stats");
      return { data: { data: { stats: { total: 8, completed: 3 } } } };
    },
  });
  const result = await service.getInquiryConversion({ period: "default" });
  assert.equal(result.rate, 37.5);
  assert.equal(result.completed, 3);
  assert.equal(result.change, null);
});

test("period conversion compares completed inquiries in each creation cohort", async () => {
  const pages = [
    [
      { createdAt: "2026-12-20T09:00:00.000Z", isCompleted: true },
      { createdAt: "2026-12-20T08:00:00.000Z", isCompleted: false },
    ],
    [
      { createdAt: "2026-12-19T09:00:00.000Z", isCompleted: true },
      { createdAt: "2026-12-19T08:00:00.000Z", isCompleted: true },
    ],
  ];
  const service = serviceWith({
    get: async (url, options) => {
      assert.equal(url, "/inquiries/vendor");
      return {
        data: {
          data: {
            inquiries: pages[options.params.page - 1],
            pagination: { pages: 2 },
          },
        },
      };
    },
  });
  const result = await service.getInquiryConversion({
    period: "custom",
    startDate: "2026-12-20",
    endDate: "2026-12-20",
  });
  assert.equal(result.total, 2);
  assert.equal(result.completed, 1);
  assert.equal(result.rate, 50);
  assert.equal(result.change, -50);
});

test("a period with no inquiries has no measurable rate", async () => {
  const service = serviceWith({
    get: async () => ({
      data: { data: { inquiries: [], pagination: { pages: 0 } } },
    }),
  });
  const result = await service.getInquiryConversion({
    period: "custom",
    startDate: "2026-12-20",
    endDate: "2026-12-20",
  });
  assert.equal(result.rate, null);
  assert.equal(result.total, 0);
});
