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

function service(get, patch, post, suspendedGet) {
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: (name) => {
      if (name === "@/services/axios")
        return {
          api: {
            get: async (url, options) =>
              url === "/users/admin/suspended"
                ? (suspendedGet?.(options) ?? {
                    data: { data: { users: [], pagination: { pages: 1 } } },
                  })
                : get(url, options),
            patch,
            post,
          },
        };
      if (name === "@/lib/property-media-security") return {};
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return exports.adminService;
}

test("suspension uses PATCH admin actions and sends a reason only when suspending", async () => {
  const calls = [];
  const api = service(undefined, async (url, body) => {
    calls.push({ url, body });
    return { data: { success: true } };
  });

  await api.setUserSuspended("user/1", true, "  Fraudulent listing  ");
  await api.setUserSuspended("user/1", false);

  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    {
      url: "/users/admin/user%2F1/suspend",
      body: { reason: "Fraudulent listing" },
    },
    { url: "/users/admin/user%2F1/unsuspend" },
  ]);
});

test("suspended list controls account state across pages and statistics", async () => {
  const suspendedPages = [];
  const users = [
    {
      id: "1",
      fullName: "One",
      email: "one@example.com",
      role: "USER",
      createdAt: "2026-01-01",
      isVerified: true,
      isSuspended: false,
    },
    {
      id: "2",
      fullName: "Two",
      email: "two@example.com",
      role: "VENDOR",
      createdAt: "2026-01-01",
      isVerified: true,
      isSuspended: false,
    },
  ];
  const api = service(
    async (_, { params }) => ({
      data: {
        data: {
          users: params.limit === 1 ? [] : users,
          pagination: { total: 2, pages: 1, page: 1 },
        },
      },
    }),
    undefined,
    undefined,
    ({ params }) => {
      suspendedPages.push(params.page);
      return {
        data: {
          data: {
            suspendedUsers:
              params.page === 1
                ? [{ userId: "1", reason: "Fraudulent listing" }]
                : [{ userId: "2", suspensionReason: "Repeated abuse" }],
            pagination: { total: 2, pages: 2 },
          },
        },
      };
    },
  );

  const page = await api.getUsers(1, 10);
  assert.equal(
    page.users.every((user) => user.isSuspended),
    true,
  );
  assert.equal(page.users[0].suspensionReason, "Fraudulent listing");
  assert.equal(page.users[1].suspensionReason, "Repeated abuse");
  const detail = await api.getUserById("2");
  assert.equal(detail?.status, "SUSPENDED");
  assert.equal(detail?.suspensionReason, "Repeated abuse");
  const stats = await api.getUserStats();
  assert.equal(stats.suspended, 2);
  assert.equal(stats.active, 0);
  assert.deepEqual(suspendedPages, [1, 2, 1, 2, 1, 2]);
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
  const api = service(
    async (_, { params: { page, limit } }) => {
      pages.push(page);
      return {
        data: {
          data: {
            users: users.slice((page - 1) * limit, page * limit),
            pagination: { total: 112, pages: 2 },
          },
        },
      };
    },
    undefined,
    undefined,
    () => ({
      data: { data: { users: [{ userId: "105" }], pagination: { pages: 1 } } },
    }),
  );
  assert.deepEqual(JSON.parse(JSON.stringify(await api.getUserStats())), {
    total: 112,
    verified: 106,
    pending: 6,
    suspended: 1,
    active: 105,
    suspensionAvailable: true,
  });
  assert.deepEqual(pages, [1, 2]);
});

test("an unavailable suspended endpoint does not blank the users page", async () => {
  const api = service(
    async () => ({
      data: {
        data: {
          users: [{ id: "1", isVerified: true }],
          pagination: { page: 1, total: 1, pages: 1 },
        },
      },
    }),
    undefined,
    undefined,
    () => {
      throw new Error("Not found");
    },
  );
  const page = await api.getUsers(1, 10);
  assert.equal(page.users.length, 1);
  assert.equal(page.suspensionAvailable, false);
  assert.deepEqual(JSON.parse(JSON.stringify(await api.getUserStats())), {
    total: 1,
    verified: 1,
    pending: 0,
    suspensionAvailable: false,
  });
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
