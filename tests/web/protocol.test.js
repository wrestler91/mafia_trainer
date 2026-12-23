import { test } from "node:test";
import assert from "node:assert/strict";
import { buildProtocol } from "../../web/js/spot/protocol.js";
import { loadDemoPublicSpot } from "../helpers/fixtures.js";

const protocol = buildProtocol(loadDemoPublicSpot());
const block = (title) => protocol.find((b) => b.title === title);

test("demo protocol has the expected blocks", () => {
  assert.deepEqual(protocol.map((b) => b.title), ["Ночь 0", "День 1", "Ночь 1", "День 2", "Ночь 2", "День 3"]);
});

test("speeches of one speaker collapse into one row", () => {
  assert.deepEqual({ ...block("День 2").rows[0] }, { label: "речь 6", text: "Вскрылся шерифом; Проверка 9: чёрный", isResult: false });
});

test("day 1 vote row and results", () => {
  const rows = block("День 1").rows;
  assert.equal(rows.find((r) => r.label === "голос.").text, "за 3: 2, 4, 6 · за 8: 1, 3, 5, 7, 8, 9, 10");
  assert.equal(rows.find((r) => r.label === "выставл.").text, "3 (выставил 5), 8 (выставил 1)");
  assert.deepEqual(rows.find((r) => r.label === "итог"), { label: "итог", text: "Ушёл 8", isResult: true });
  assert.equal(block("Ночь 1").rows[0].text, "Убит 2");
  assert.deepEqual(block("Ночь 1").rows[1], { label: "ЛХ 2", text: "3, 6, 9", isResult: false });
});

test("miss, removal and a second vote render", () => {
  const spot = loadDemoPublicSpot();
  spot.publicLog = spot.publicLog.map((e) => (e.type === "killed" && e.night === 2 ? { type: "miss", night: 2 } : e));
  spot.publicLog.push({ type: "vote", day: 3, ballots: [{ target: 9, voters: [1] }] });
  spot.publicLog.push({ type: "eliminated", day: 3, seat: 9, how: "removed" });
  const p = buildProtocol(spot);
  assert.equal(p.find((b) => b.title === "Ночь 2").rows[0].text, "Промах");
  const day3 = p.find((b) => b.title === "День 3").rows;
  assert.equal(day3.filter((r) => r.label === "голос.").length, 1);
  assert.equal(day3.find((r) => r.label === "итог").text, "Удалён 9");
});

test("night phase includes the night block of the current number", () => {
  const spot = loadDemoPublicSpot();
  spot.phase = { period: "night", number: 2, stage: "night" };
  assert.equal(buildProtocol(spot).at(-1).title, "Ночь 2");
});

test("first-day split renders as one short row", () => {
  const splitText = (decidedBy) => {
    const spot = loadDemoPublicSpot();
    spot.publicLog = [{ type: "split", day: 1, seats: [1, 5], decidedBy }, ...spot.publicLog.filter((e) => e.day !== 1)];
    return buildProtocol(spot).find((b) => b.title === "День 1").rows;
  };
  assert.deepEqual(splitText(1), [{ label: "попил", text: "Попились 1 и 5 по просьбе 1-го игрока", isResult: true }]);
  assert.equal(splitText(10)[0].text, "Попились 1 и 5 по решению 10-го игрока");
});

test("a nominee without votes is shown with a dash", () => {
  const spot = loadDemoPublicSpot();
  spot.publicLog.push({ type: "vote", day: 3, ballots: [{ target: 9, voters: [1] }, { target: 6, voters: [] }] });
  const rows = buildProtocol(spot).find((b) => b.title === "День 3").rows;
  assert.equal(rows.find((r) => r.label === "голос.").text, "за 9: 1 · за 6: —");
});

test("lift votes render after the split row", () => {
  const spot = loadDemoPublicSpot();
  const split = { type: "split", day: 1, seats: [1, 5], decidedBy: 1, liftVoters: [4, 5, 7] };
  spot.publicLog = [split, ...spot.publicLog.filter((e) => e.day !== 1)];
  const rows = buildProtocol(spot).find((b) => b.title === "День 1").rows;
  assert.deepEqual(rows[1], { label: "подъём", text: "За подъём обоих: 4, 5, 7", isResult: false });
});

test("lift votes of a later day render after the last ballot row", () => {
  const rowsFor = (extra) => {
    const spot = loadDemoPublicSpot();
    const ballots = [{ target: 9, voters: [1] }, { target: 6, voters: [3] }];
    spot.publicLog.push({ type: "vote", day: 3, ballots }, { type: "vote", day: 3, ballots, ...extra });
    return buildProtocol(spot).find((b) => b.title === "День 3").rows;
  };
  const passed = rowsFor({ liftVoters: [1, 3, 4] });
  assert.deepEqual(passed.map((r) => r.label).slice(-3), ["голос.", "голос.", "подъём"]);
  assert.equal(passed.at(-1).text, "За подъём всех поделивших: 1, 3, 4");
  assert.equal(rowsFor({ liftVoters: [] }).at(-1).text, "За подъём всех поделивших: —");
  assert.equal(rowsFor({}).some((r) => r.label === "подъём"), false);
});
