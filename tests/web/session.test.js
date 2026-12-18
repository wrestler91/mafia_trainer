import { test } from "node:test";
import assert from "node:assert/strict";
import { nextHref, parseLocation, progress } from "../../web/js/trainer/session.js";
import { MAX_SESSION } from "../../web/js/config.js";

test("parseLocation handles single and session modes", () => {
  assert.deepEqual(parseLocation("?spot=peaceful-popil-3-001"), { mode: "single", spotId: "peaceful-popil-3-001" });
  assert.deepEqual(parseLocation("?s=a-001,b-002&i=1"), { mode: "session", ids: ["a-001", "b-002"], index: 1 });
  assert.deepEqual(parseLocation("?s=a-001"), { mode: "session", ids: ["a-001"], index: 0 });
});

test("parseLocation rejects bad input", () => {
  for (const search of ["", "?foo=1", "?s=a-001&i=3", "?s=a-001&i=-1", "?s=a-001&i=x", "?s=a/b", "?spot=A/B", "?s=a-001,,b"]) {
    assert.equal(parseLocation(search).mode, "invalid", search);
  }
});

test("session length is capped at MAX_SESSION", () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => `s-${i}`).join(",");
  assert.equal(parseLocation(`?s=${ids(MAX_SESSION)}&i=0`).mode, "session");
  assert.equal(parseLocation(`?s=${ids(MAX_SESSION + 1)}&i=0`).mode, "invalid");
});

test("nextHref and progress", () => {
  const loc = parseLocation("?s=a-001,b-002&i=0");
  assert.equal(nextHref(loc), "trainer?s=a-001,b-002&i=1");
  assert.deepEqual(progress(loc), { current: 1, total: 2 });
  assert.equal(nextHref(parseLocation("?s=a-001,b-002&i=1")), null);
  assert.equal(nextHref(parseLocation("?spot=a-001")), null);
  assert.equal(progress(parseLocation("?spot=a-001")), null);
});

test("isLastInSession", async () => {
  const { isLastInSession } = await import("../../web/js/trainer/session.js");
  assert.equal(isLastInSession(parseLocation("?s=a-001,b-002&i=1")), true);
  assert.equal(isLastInSession(parseLocation("?s=a-001,b-002&i=0")), false);
  assert.equal(isLastInSession(parseLocation("?spot=a-001")), false);
});
