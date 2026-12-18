import { test } from "node:test";
import assert from "node:assert/strict";
import { analysisFileName, renderTag, toAnalysis, toPublicSpot } from "../../scripts/lib/split.js";
import { fillTemplate } from "../../web/js/spot/template.js";
import { loadContext, loadDemoSpot } from "../helpers/fixtures.js";

const ctx = loadContext();
const tagsById = new Map(ctx.tags.tags.map((t) => [t.id, t]));

test("public spot hides analysis fields and resolves titles", () => {
  const spot = loadDemoSpot();
  const before = structuredClone(spot);
  const pub = toPublicSpot(spot, ctx, "analysis/x.json");
  for (const key of ["evaluation", "explanation", "trueRoles", "author", "$schema"]) {
    assert.equal(key in pub, false, key);
  }
  assert.equal(pub.topic.title, "Попил 3-х");
  assert.equal(pub.ruleset.title, "ФИИМ");
  assert.equal(pub.analysisFile, "analysis/x.json");
  assert.deepEqual(spot, before);
});

test("speech tags get rendered text", () => {
  const pub = toPublicSpot(loadDemoSpot(), ctx, "a");
  const tag = pub.speechTags.find((t) => t.day === 2 && t.speaker === 6 && t.tag === "check_black");
  assert.equal(tag.text, "Проверка 9: чёрный");
  assert.equal(pub.speechTags.find((t) => t.tag === "version").text, "Видит чёрными 3, 9");
  assert.throws(() => renderTag({ tag: "nope" }, tagsById));
});

test("analysis file name is stable, order independent and content sensitive", () => {
  const spot = loadDemoSpot();
  const name = analysisFileName(toAnalysis(spot));
  assert.match(name, /^analysis\/peaceful-popil-3-001\.[0-9a-f]{12}\.json$/);
  const reordered = { ...spot, explanation: Object.fromEntries(Object.entries(spot.explanation).reverse()) };
  reordered.evaluation = spot.evaluation.map((e) => Object.fromEntries(Object.entries(e).reverse()));
  assert.equal(analysisFileName(toAnalysis(reordered)), name);
  const changed = structuredClone(spot);
  changed.evaluation[0].grade = "best";
  assert.notEqual(analysisFileName(toAnalysis(changed)), name);
});

test("toAnalysis sets trueRoles null when absent", () => {
  assert.equal(toAnalysis(loadDemoSpot()).trueRoles, null);
});

test("fillTemplate throws on a missing param", () => {
  assert.throws(() => fillTemplate("a {x}", {}), /Missing template param: x/);
  assert.equal(fillTemplate("a {x}", { x: 1 }), "a 1");
});
