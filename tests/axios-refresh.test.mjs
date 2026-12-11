import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/services/axios.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

function setup() {
  const refreshes = [];
  let epoch = 0;
  let ending = false;
  const state = {
    accessToken: "expired",
    isAuthenticated: true,
    setAccessToken(token) {
      this.accessToken = token;
    },
    clearAuth() {
      this.accessToken = null;
      this.isAuthenticated = false;
      epoch += 1;
      ending = true;
    },
  };
  const retry = async (request) => ({ data: request.headers.Authorization });
  retry.interceptors = {
    request: { use() {} },
    response: {
      use(_success, failure) {
        retry.onError = failure;
      },
    },
  };
  const axios = {
    create: () => retry,
    post: () => {
      return new Promise((resolve, reject) => {
        refreshes.push({ resolve, reject });
      });
    },
  };
  const exports = {};
  const window = {
    location: { pathname: "/admin/users", search: "", href: "" },
  };
  vm.runInNewContext(compiled, {
    exports,
    window,
    require(name) {
      if (name === "axios") return { __esModule: true, default: axios };
      if (name === "@/services/auth-session-lifecycle") {
        return { getSessionEpoch: () => epoch, isSessionEnding: () => ending };
      }
      if (name === "@/store/auth.store")
        return { useAuthStore: { getState: () => state } };
      if (name === "@/lib/backend-url")
        return {
          getBackendApiBaseUrl: () => "https://api.example.test/api/v1",
        };
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return {
    retry,
    state,
    window,
    refreshes,
    switchSession: () => {
      epoch += 1;
      state.accessToken = "new-session";
    },
  };
}

test("parallel 401 requests all settle when refresh fails", async () => {
  const { retry, state, window, refreshes } = setup();
  const failures = ["/users", "/properties"].map((url) =>
    retry.onError({ response: { status: 401 }, config: { url, headers: {} } }),
  );
  assert.equal(refreshes.length, 1);
  refreshes[0].reject(new Error("Refresh unavailable"));
  const results = await Promise.allSettled(failures);
  assert.deepEqual(
    results.map((result) => result.status),
    ["rejected", "rejected"],
  );
  assert.equal(state.isAuthenticated, false);
  assert.equal(window.location.href.startsWith("/admin/login?redirect="), true);
});

test("a new login does not reuse the previous session's refresh", async () => {
  const { retry, state, refreshes, switchSession } = setup();
  const oldRequest = retry.onError({
    response: { status: 401 },
    config: { url: "/users", headers: {} },
  });
  switchSession();
  const newRequest = retry.onError({
    response: { status: 401 },
    config: { url: "/properties", headers: {} },
  });
  assert.equal(refreshes.length, 2);
  refreshes[0].resolve({ data: { accessToken: "old-token" } });
  await assert.rejects(oldRequest, /session ended/);
  refreshes[1].resolve({ data: { accessToken: "new-token" } });
  assert.equal((await newRequest).data, "Bearer new-token");
  assert.equal(state.accessToken, "new-token");
});
