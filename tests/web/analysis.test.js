import { test } from "node:test";
import assert from "node:assert/strict";
import { toAnalysisModel } from "../../web/js/spot/analysis.js";
import { toViewModel } from "../../web/js/spot/normalize.js";
import { loadDemoAnalysis, loadDemoPublicSpot } from "../helpers/fixtures.js";

const view = toViewModel(loadDemoPublicSpot());

test("choosing A: blunder, rows ordered by grade, best key B", () => {
  const model = toAnalysisModel(view, loadDemoAnalysis(), "A");
  assert.equal(model.grade, "blunder");
  assert.equal(model.gradeLabel, "Грубая ошибка");
  assert.equal(model.answerHead, "Голосовать в 9");
  assert.deepEqual(model.rows.map((r) => r.key), ["B", "C", "A"]);
  assert.deepEqual(model.bestKeys, ["B"]);
  assert.equal(model.explanation.length, 3);
  assert.equal(model.trueRoles, null);
  assert.equal(model.rows[0].comment, null);
});

test("version or id mismatch throws", () => {
  assert.throws(() => toAnalysisModel(view, { ...loadDemoAnalysis(), version: 2 }, "A"));
  assert.throws(() => toAnalysisModel(view, { ...loadDemoAnalysis(), id: "x" }, "A"));
});

test("only present explanation fields and true roles are mapped", () => {
  const analysis = loadDemoAnalysis();
  delete analysis.explanation.calculation;
  analysis.trueRoles = [{ seat: 6, role: "mafia" }, { seat: 9, role: "sheriff" }];
  analysis.evaluation[1].comment = "Верно";
  const model = toAnalysisModel(view, analysis, "B");
  assert.deepEqual(model.explanation.map((e) => e.heading), ["Принцип", "Типичная ошибка"]);
  assert.deepEqual(model.trueRoles, [{ seat: 6, roleLabel: "Мафия" }, { seat: 9, roleLabel: "Шериф" }]);
  assert.equal(model.rows[0].comment, "Верно");
});
