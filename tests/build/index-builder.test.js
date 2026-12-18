import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIndex, selectSpots } from "../../scripts/lib/index-builder.js";
import { loadDemoSpot } from "../helpers/fixtures.js";

const withStatus = (id, status, role = "peaceful", topic = "popil-3") => ({ ...loadDemoSpot(), id, status, topic, hero: { seat: 4, role } });

test("selectSpots keeps public statuses unless drafts are included", () => {
  const spots = ["published", "disputed", "draft", "review"].map((s) => withStatus(`peaceful-popil-3-00${s.length}`, s));
  assert.deepEqual(selectSpots(spots, false).map((s) => s.status), ["published", "disputed"]);
  assert.equal(selectSpots(spots, true).length, 4);
});

test("buildIndex has the expected fields and is sorted by role, topic, id", () => {
  const spots = [withStatus("sheriff-b-002", "published", "sheriff", "b"), withStatus("peaceful-z-001", "draft", "peaceful", "z"), withStatus("peaceful-a-002", "draft", "peaceful", "a")];
  const index = buildIndex(spots);
  assert.equal(index.formatVersion, 1);
  assert.deepEqual(index.spots.map((s) => s.id), ["peaceful-a-002", "peaceful-z-001", "sheriff-b-002"]);
  assert.deepEqual(Object.keys(index.spots[0]), ["id", "version", "status", "role", "topic", "difficulty", "layer"]);
});
