import { test } from "node:test";
import assert from "node:assert/strict";
import { filterSpots, filtersToSearch, parseFilters, pickSession } from "../../web/js/select/pick.js";
import { DEFAULT_SESSION, MAX_SESSION } from "../../web/js/config.js";

const entry = (id, over = {}) => ({ id, version: 1, status: "published", role: "peaceful", topic: "popil-3", difficulty: 2, layer: "calculated", ...over });
const index = {
  spots: [
    entry("a-001"),
    entry("b-002", { topic: "vote", difficulty: 1 }),
    entry("c-003", { status: "disputed" }),
    entry("d-004", { status: "draft" }),
    entry("e-005", { role: "sheriff" }),
  ],
};
const ids = (list) => list.map((s) => s.id);

test("filterSpots filters by role, topic, difficulty and status", () => {
  assert.deepEqual(ids(filterSpots(index, { role: "peaceful" })), ["a-001", "b-002"]);
  assert.deepEqual(ids(filterSpots(index, { role: "peaceful", topics: ["vote"] })), ["b-002"]);
  assert.deepEqual(ids(filterSpots(index, { role: "peaceful", difficulties: [2] })), ["a-001"]);
  assert.deepEqual(ids(filterSpots(index, { role: "peaceful", includeDrafts: true })), ["a-001", "b-002", "c-003", "d-004"]);
});

test("pickSession is deterministic with a stub, bounded and non-mutating", () => {
  const entries = index.spots.slice(0, 4);
  const before = structuredClone(entries);
  const stub = () => 0;
  const first = pickSession(entries, 2, stub);
  assert.deepEqual(first, pickSession(entries, 2, stub));
  assert.equal(first.length, 2);
  assert.equal(pickSession(entries, 99).length, 4);
  assert.equal(pickSession(entries, 0).length, 1);
  assert.deepEqual(entries, before);
});

test("parseFilters whitelists input and clamps count", () => {
  assert.equal(parseFilters("?role=admin").role, "peaceful");
  assert.equal(parseFilters("").count, DEFAULT_SESSION);
  assert.equal(parseFilters("?count=9999").count, MAX_SESSION);
  assert.equal(parseFilters("?count=0").count, 1);
  assert.deepEqual(parseFilters("?topics=ok-1,BAD/x&d=1,7,2").topics, ["ok-1"]);
  assert.deepEqual(parseFilters("?d=1,7,2").difficulties, [1, 2]);
});

test("filters survive a search round trip", () => {
  const filters = { role: "sheriff", topics: ["popil-2", "will"], difficulties: [1, 3], count: 7, preview: true };
  assert.deepEqual(parseFilters(filtersToSearch(filters)), filters);
  const plain = { role: "peaceful", topics: [], difficulties: [], count: DEFAULT_SESSION, preview: false };
  assert.deepEqual(parseFilters(filtersToSearch(plain)), plain);
});
