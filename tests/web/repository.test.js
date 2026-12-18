import { test } from "node:test";
import assert from "node:assert/strict";
import { DataError, createRepository } from "../../web/js/data/repository.js";
import { UI } from "../../web/js/strings.js";
import { loadDemoAnalysis, loadDemoPublicSpot } from "../helpers/fixtures.js";

const spot = loadDemoPublicSpot();
const index = { formatVersion: 1, spots: [{ id: spot.id }] };

function stubFetch(routes, calls = []) {
  return async (url) => {
    calls.push(url);
    const hit = routes[url];
    if (hit instanceof Error) { throw hit; }
    if (!hit) { return { ok: false, status: 404, json: async () => ({}) }; }
    return { ok: hit.status === undefined, status: hit.status ?? 200, json: async () => hit.body };
  };
}

const okRoutes = () => ({
  "data/index.json": { body: index },
  [`data/spots/${spot.id}.json`]: { body: spot },
  [`data/${spot.analysisFile}`]: { body: loadDemoAnalysis() },
});

test("index is memoized", async () => {
  const calls = [];
  const repo = createRepository(stubFetch(okRoutes(), calls));
  await repo.loadIndex();
  await repo.loadIndex();
  assert.equal(calls.length, 1);
});

test("spot and analysis load", async () => {
  const repo = createRepository(stubFetch(okRoutes()));
  const loaded = await repo.loadSpot(spot.id);
  assert.equal((await repo.loadAnalysis(loaded)).id, spot.id);
});

test("id outside the index is rejected", async () => {
  const repo = createRepository(stubFetch(okRoutes()));
  await assert.rejects(repo.loadSpot("nope"), (e) => e instanceof DataError && e.message === UI.notFound);
});

test("HTTP 500 and network failure become DataError", async () => {
  const bad = createRepository(stubFetch({ "data/index.json": { status: 500 } }));
  await assert.rejects(bad.loadIndex(), (e) => e.message === UI.network);
  const boom = new Error("offline");
  const down = createRepository(stubFetch({ "data/index.json": boom }));
  await assert.rejects(down.loadIndex(), (e) => e.message === UI.network && e.cause === boom);
});

test("404 on the analysis means a stale page", async () => {
  const routes = okRoutes();
  delete routes[`data/${spot.analysisFile}`];
  const repo = createRepository(stubFetch(routes));
  const loaded = await repo.loadSpot(spot.id);
  await assert.rejects(repo.loadAnalysis(loaded), (e) => e.message === UI.staleSpot);
});

test("newer formatVersion asks to reload; older is generic", async () => {
  const newer = createRepository(stubFetch({ "data/index.json": { body: { ...index, formatVersion: 2 } } }));
  await assert.rejects(newer.loadIndex(), (e) => e.message === UI.reloadPage);
  const older = createRepository(stubFetch({ "data/index.json": { body: { ...index, formatVersion: 0 } } }));
  await assert.rejects(older.loadIndex(), (e) => e.message === UI.generic);
});

test("malicious analysis file names are rejected without fetching", async () => {
  const calls = [];
  const repo = createRepository(stubFetch(okRoutes(), calls));
  for (const analysisFile of ["../x.json", "https://evil.example/a.json"]) {
    await assert.rejects(repo.loadAnalysis({ analysisFile }), DataError);
  }
  assert.equal(calls.length, 0);
});

test("malformed spot and topics are rejected", async () => {
  const routes = okRoutes();
  routes[`data/spots/${spot.id}.json`] = { body: { ...spot, seats: [] } };
  routes["data/topics.json"] = { body: {} };
  const repo = createRepository(stubFetch(routes));
  await assert.rejects(repo.loadSpot(spot.id), (e) => e.message === UI.generic);
  await assert.rejects(repo.loadTopics(), (e) => e.message === UI.generic);
  routes["data/topics.json"] = { body: [] };
  assert.deepEqual(await repo.loadTopics(), []);
});
