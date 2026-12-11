import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL(
    "../src/features/dashboard/lib/buyer-shortlet-booking-store.ts",
    import.meta.url,
  ),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

function memoryStorage() {
  const data = new Map();
  return {
    get length() {
      return data.size;
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

test("booking fallback migrates out of persistent storage without contact details", () => {
  const localStorage = memoryStorage();
  const sessionStorage = memoryStorage();
  const key = "propertyark:buyer-shortlet-bookings:v1:buyer-1";
  localStorage.setItem(
    key,
    JSON.stringify([
      {
        id: "booking-1",
        propertyId: "property-1",
        propertyName: "Flat",
        guestName: "Buyer",
        guestInitials: "B",
        checkIn: "2026-12-11",
        checkOut: "2026-12-12",
        nights: 1,
        amount: 10000,
        status: "PENDING",
        guestEmail: "private@example.com",
        vendorPhone: "123456",
      },
    ]),
  );
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    window: { localStorage, sessionStorage },
  });

  const bookings = exports.getStoredBuyerBookings("buyer-1");
  assert.equal(bookings.length, 1);
  assert.equal(localStorage.getItem(key), null);
  assert.equal(
    sessionStorage.getItem(key).includes("private@example.com"),
    false,
  );
  assert.equal(sessionStorage.getItem(key).includes("123456"), false);
  assert.equal(bookings[0].propertyName, "Flat");
});
