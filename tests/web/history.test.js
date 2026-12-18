import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistory } from "../../web/js/data/history.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, data };
}
const KEY = "mafia-trainer:history";
const answer = (spotId, grade, version = 1) => ({ spotId, version, choice: "A", grade });

test("record then list round-trips", () => {
  const log = createHistory(memoryStorage());
  log.record(answer("s-001", "best"));
  const [entry] = log.list();
  assert.equal(entry.spotId, "s-001");
  assert.ok(entry.at);
});

test("history is trimmed to the last 1000 entries", () => {
  const storage = memoryStorage();
  const log = createHistory(storage);
  const seed = Array.from({ length: 1000 }, (_, i) => ({ ...answer(`s-${i}`, "ok"), at: "x" }));
  storage.setItem(KEY, JSON.stringify(seed));
  log.record(answer("new", "best"));
  const list = log.list();
  assert.equal(list.length, 1000);
  assert.equal(list.at(-1).spotId, "new");
  assert.equal(list[0].spotId, "s-1");
});

test("corrupted storage reads as empty, malformed entries are dropped", () => {
  assert.deepEqual(createHistory(memoryStorage({ [KEY]: "{oops" })).list(), []);
  assert.deepEqual(createHistory(memoryStorage({ [KEY]: '{"a":1}' })).list(), []);
  assert.deepEqual(createHistory(memoryStorage({ [KEY]: '[1,{"spotId":"x"}]' })).list(), []);
  assert.deepEqual(createHistory(undefined).list(), []);
});

test("a throwing setItem does not throw", () => {
  const storage = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
  const original = console.warn;
  console.warn = () => {};
  try {
    assert.doesNotThrow(() => createHistory(storage).record(answer("s", "best")));
  } finally {
    console.warn = original;
  }
});

test("stats count unique spot versions and grade the first attempt only", () => {
  const log = createHistory(memoryStorage());
  log.record(answer("s-001", "slip"));
  log.record(answer("s-001", "best"));
  assert.deepEqual(log.stats(), { answered: 1, best: 0 });
  log.record(answer("s-001", "best", 2));
  assert.deepEqual(log.stats(), { answered: 2, best: 1 });
});

test("two instances over one storage keep each other's entries", () => {
  const storage = memoryStorage();
  const a = createHistory(storage);
  const b = createHistory(storage);
  a.record(answer("one", "best"));
  b.record(answer("two", "best"));
  assert.deepEqual(a.list().map((e) => e.spotId), ["one", "two"]);
});
