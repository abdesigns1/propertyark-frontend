import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(
  new URL("../src/lib/seasonal-homepage.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports, Intl, Date });

test("the Christmas greeting begins on December 23 in Lagos", () => {
  assert.equal(
    exports.seasonalHomePhase(new Date("2026-12-22T22:59:59.000Z")),
    null,
  );
  assert.equal(
    exports.seasonalHomePhase(new Date("2026-12-22T23:00:00.000Z")),
    "christmas",
  );
});

test("the New Year greeting switches on January 1 and ends after January 3", () => {
  assert.equal(
    exports.seasonalHomePhase(new Date("2026-12-31T23:00:00.000Z")),
    "new-year",
  );
  assert.equal(
    exports.seasonalHomePhase(new Date("2027-01-03T22:59:59.000Z")),
    "new-year",
  );
  assert.equal(
    exports.seasonalHomePhase(new Date("2027-01-03T23:00:00.000Z")),
    null,
  );
  assert.equal(
    exports.seasonalHomePhase(new Date("2027-12-25T12:00:00.000Z")),
    null,
  );
});
