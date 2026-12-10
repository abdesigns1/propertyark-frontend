import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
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
  },
}).outputText;

function service(get, patch) {
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (name === "@/services/axios") return { api: { get, patch } };
      if (name === "@/lib/property-media-security") return {};
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return exports.adminService;
}

test("suspension updates only the documented account control", async () => {
  const calls = [];
  const api = service(undefined, async (url, body) => {
    calls.push({ url, body });
    return { data: { success: true } };
  });

  await api.setUserSuspended("user/1", true);
  await api.setUserSuspended("user/1", false);

  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { url: "/users/user%2F1", body: { isSuspended: true } },
    { url: "/users/user%2F1", body: { isSuspended: false } },
  ]);
});

test("admin role changes use the documented profile endpoint and return the updated user", async () => {
  const calls = [];
  const api = service(undefined, async (url, body) => {
    calls.push({ url, body });
    return { data: { data: { user: { id: "user/1", role: body.role } } } };
  });

  const vendor = await api.updateUserRole("user/1", "VENDOR");
  const user = await api.updateUserRole("user/1", "USER");

  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { url: "/users/user%2F1", body: { role: "VENDOR" } },
    { url: "/users/user%2F1", body: { role: "USER" } },
  ]);
  assert.equal(vendor.role, "VENDOR");
  assert.equal(user.role, "USER");
});

test("canonical total uses a lightweight unfiltered users request", async () => {
  const api = service(async (url, { params }) => {
    assert.equal(url, "/users/");
    assert.equal(params.limit, 1);
    assert.equal(params.page, 1);
    assert.equal(params.role, undefined);
    return { data: { data: { users: [], pagination: { total: 112 } } } };
  });
  assert.equal(await api.getUserTotal(), 112);
});

test("breakdowns include accounts after the first 100", async () => {
  const users = Array.from({ length: 112 }, (_, i) => ({
    id: String(i),
    isVerified: i < 106,
    isSuspended: i === 105,
  }));
  const pages = [];
  const api = service(async (_, { params: { page, limit } }) => {
    pages.push(page);
    return {
      data: {
        data: {
          users: users.slice((page - 1) * limit, page * limit),
          pagination: { total: 112, pages: 2 },
        },
      },
    };
  });
  assert.deepEqual(JSON.parse(JSON.stringify(await api.getUserStats())), {
    total: 112,
    verified: 106,
    pending: 6,
    suspended: 1,
    active: 105,
  });
  assert.deepEqual(pages, [1, 2]);
});

test("a failed later page rejects instead of returning incomplete counts", async () => {
  const api = service(async (_, { params: { page } }) => {
    if (page === 2) throw new Error("Unavailable");
    return { data: { data: { users: [], pagination: { pages: 2 } } } };
  });
  await assert.rejects(api.getUserStats(), /Unavailable/);
});

test("individual user lookup includes accounts beyond the first 100", async () => {
  const pages = [];
  const api = service(async (_, { params: { page } }) => {
    pages.push(page);
    return {
      data: {
        data: {
          users: page === 1 ? [{ id: "first" }] : [{ id: "later" }],
          pagination: { total: 101, pages: 2 },
        },
      },
    };
  });

  assert.equal((await api.getUserById("later"))?.id, "later");
  assert.deepEqual(pages, [1, 2]);
});
