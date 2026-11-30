import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { escapeCsvCell, serializeCsv } = require("../lib/security/csv.cjs");

test("neutralizes spreadsheet formula prefixes, including leading whitespace", () => {
  for (const payload of ["=1+1", "+SUM(A1:A2)", "-1+1", "@SUM(A1)", "\t=1+1", "\u000b=1+1"]) {
    assert.equal(escapeCsvCell(payload), `"\'${payload}"`);
  }
});

test("preserves numeric negatives and safely quotes ordinary CSV content", () => {
  assert.equal(escapeCsvCell(-12), '"-12"');
  assert.equal(escapeCsvCell('lipstick, "rose"'), '"lipstick, ""rose"""');
});

test("serializes rows with CRLF and formula-safe cells", () => {
  assert.equal(
    serializeCsv([["Name", "Total"], ["=1+1", 1250]]),
    '"Name","Total"\r\n"\'=1+1","1250"'
  );
});
