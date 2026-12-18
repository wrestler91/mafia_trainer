import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { headersFor, parseHeaders } from "../../scripts/lib/headers.js";

const real = parseHeaders(fs.readFileSync(new URL("../../web/_headers", import.meta.url), "utf8"));

test("parseHeaders reads patterns, headers and skips comments", () => {
  const rules = parseHeaders("# c\n/a\n  X-One: 1\n  X-Two: a: b\n\n/b/*\n  X-Three: 3\n");
  assert.deepEqual(rules, [
    { pattern: "/a", headers: [["X-One", "1"], ["X-Two", "a: b"]] },
    { pattern: "/b/*", headers: [["X-Three", "3"]] },
  ]);
});

test("parseHeaders reports the line of an orphan or malformed header", () => {
  assert.throws(() => parseHeaders("  X-One: 1\n"), /_headers:1/);
  assert.throws(() => parseHeaders("/a\n  broken\n"), /_headers:2/);
});

test("every page gets the CSP", () => {
  assert.match(headersFor(real, "/trainer").get("content-security-policy"), /default-src 'self'/);
});

test("data paths get exactly one Cache-Control value", () => {
  const analysis = "/data/analysis/x.0123456789ab.json";
  for (const p of ["/data/index.json", "/data/topics.json", "/data/spots/x.json", analysis]) {
    const value = headersFor(real, p).get("cache-control");
    assert.ok(value, p);
    assert.equal(value.includes(","), p === analysis, `${p}: ${value}`);
  }
  assert.equal(headersFor(real, analysis).get("cache-control"), "public, max-age=31536000, immutable");
});

test("overlapping rules are joined with a comma", () => {
  const rules = parseHeaders("/*\n  X-A: 1\n/x\n  X-A: 2\n");
  assert.equal(headersFor(rules, "/x").get("x-a"), "1, 2");
  assert.equal(headersFor(rules, "/y").get("x-a"), "1");
});
