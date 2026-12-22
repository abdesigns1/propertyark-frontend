import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/services/chat.service.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;

function service(session) {
  const calls = [];
  const api = {
    get: async (url) => {
      assert.equal(url, "/chat/sessions");
      return { data: { data: { sessions: [session] } } };
    },
    patch: async (url, body) => {
      calls.push({ url, body });
      return { data: { success: true } };
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require(name) {
      if (name === "@/services/axios") return { api };
      if (name === "axios") return { isAxiosError: () => false };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return { chatService: exports.chatService, calls };
}

test("admin resolves an active support ticket using the request ID, not the session ID", async () => {
  const { chatService, calls } = service({
    id: "session-123",
    type: "SUPPORT",
    status: "ACTIVE",
    request: {
      id: "request-456",
      status: "ASSIGNED",
      assignedStaffId: "admin-789",
      priority: "HIGH",
    },
  });

  const [request] = await chatService.getPendingSupport("ACTIVE");
  assert.equal(request.id, "session-123");
  assert.equal(request.requestId, "request-456");
  assert.equal(request.assignedStaff.id, "admin-789");
  assert.equal(request.priority, "HIGH");

  await chatService.resolveSupport(request, "The issue was resolved.");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/chat/support/request-456/resolve");
  assert.equal(calls[0].body.resolutionNote, "The issue was resolved.");
});

test("resolved support requests come from the request archive, including later pages", async () => {
  const calls = [];
  const api = {
    get: async (url, options) => {
      calls.push({ url, params: options.params });
      assert.equal(url, "/chat/support/pending");
      const page = options.params.page;
      return {
        data: {
          data: {
            requests: [{
              id: `request-${page}`,
              status: "RESOLVED",
              resolvedAt: `2026-12-2${page}T14:05:00.000Z`,
              priority: page === 1 ? "HIGH" : "LOW",
              subject: `Support request ${page}`,
              user: { id: "user-1", fullName: "Customer" },
              session: { id: `session-${page}`, status: "ENDED" },
            }],
            pagination: { page, pages: 2, total: 2 },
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
      if (name === "axios") return { isAxiosError: () => false };
      throw new Error(`Unexpected import: ${name}`);
    },
  });

  const requests = await exports.chatService.getPendingSupport("RESOLVED");
  assert.equal(requests.length, 2);
  assert.equal(requests.map((request) => request.requestId).join(","), "request-1,request-2");
  assert.equal(requests.map((request) => request.id).join(","), "session-1,session-2");
  assert.equal(requests[0].updatedAt, "2026-12-21T14:05:00.000Z");
  assert.equal(requests.map((request) => request.priority).join(","), "HIGH,LOW");
  assert.ok(calls.every((call) => call.params.status === "RESOLVED"));
});
