import { test } from "node:test";
import assert from "node:assert/strict";
import { toViewModel } from "../../web/js/spot/normalize.js";
import { loadDemoPublicSpot } from "../helpers/fixtures.js";

const view = toViewModel(loadDemoPublicSpot());
const seat = (v, n) => v.seats.find((s) => s.n === n);

test("demo view reproduces the prototype marks", () => {
  assert.deepEqual(seat(view, 1).marks, [{ kind: "red", n: 9 }]);
  assert.deepEqual(seat(view, 3).marks, [{ kind: "order", n: 3 }, { kind: "lh" }]);
  assert.deepEqual(seat(view, 5).marks, [{ kind: "red", n: 6 }]);
  assert.deepEqual(seat(view, 6).marks, [{ kind: "order", n: 2 }, { kind: "black", n: 9 }, { kind: "lh" }]);
  assert.deepEqual(seat(view, 9).marks, [{ kind: "order", n: 1 }, { kind: "black", n: 6 }, { kind: "lh" }]);
});

test("demo view reproduces seat states and texts", () => {
  assert.equal(seat(view, 2).out, "night");
  assert.equal(seat(view, 2).note, "убит · Н1");
  assert.equal(seat(view, 7).note, "убит · Н2");
  assert.equal(seat(view, 8).out, "day");
  assert.equal(seat(view, 8).note, "ушёл · Д1");
  assert.equal(seat(view, 10).note, "ушёл · Д2");
  assert.equal(seat(view, 4).me, true);
  assert.deepEqual([6, 9], view.seats.filter((s) => s.sheriff).map((s) => s.n));
  assert.deepEqual([3, 6, 9], view.seats.filter((s) => s.focus).map((s) => s.n));
  assert.deepEqual([...view.order], [9, 6, 3]);
  assert.deepEqual({ ...view.center }, { kicker: "День 3 · Голосование", main: "На голосовании: 9 · 6 · 3", sub: "В игре 6 из 10" });
  assert.equal(view.now, "Сейчас: голосование. Кандидаты: 9, 6, 3.");
  assert.deepEqual(view.options.map((o) => o.head), ["Голосовать в 9", "Голосовать в 6", "Голосовать в 3"]);
  assert.equal(seat(view, 3).fouls, 2);
});

function variant(change) {
  const spot = loadDemoPublicSpot();
  change(spot);
  return toViewModel(spot);
}

test("sheriff hero sees own checks as known roles", () => {
  const v = variant((s) => {
    s.hero.role = "sheriff";
    s.hiddenKnowledge = { checks: [{ night: 1, seat: 1, result: "red" }, { night: 2, seat: 8, result: "black" }] };
  });
  assert.equal(seat(v, 1).known, "red");
  assert.equal(seat(v, 8).known, "black");
});

test("mafia hero sees partners and self", () => {
  const v = variant((s) => {
    s.hero.role = "mafia";
    s.hiddenKnowledge = { partners: [{ seat: 6, role: "mafia" }, { seat: 8, role: "don" }] };
  });
  assert.equal(seat(v, 4).known, "mafia");
  assert.equal(seat(v, 6).known, "mafia");
  assert.equal(seat(v, 8).known, "don");
});

test("don checks map to sheriff and red", () => {
  const v = variant((s) => {
    s.hero.role = "don";
    s.hiddenKnowledge = { partners: [], checks: [{ night: 1, seat: 6, result: "sheriff" }, { night: 2, seat: 3, result: "notSheriff" }] };
  });
  assert.equal(seat(v, 6).known, "sheriff");
  assert.equal(seat(v, 3).known, "red");
  assert.equal(seat(v, 4).known, "don");
});

test("nomination stage centre, free option and removed seat", () => {
  const v = variant((s) => {
    s.phase.stage = "nomination";
    s.options[0].action = { type: "free", label: "Свой вариант" };
    s.seats[7].status = "removed";
    s.publicLog = s.publicLog.map((e) => (e.type === "eliminated" && e.seat === 8 ? { ...e, how: "removed" } : e));
  });
  assert.equal(v.center.main, "Выставлены: 9 · 6 · 3");
  assert.equal(v.options[0].head, "Свой вариант");
  assert.equal(seat(v, 8).note, "удалён · Д1");
});

test("no nominations and generic stage", () => {
  const none = variant((s) => {
    s.phase.stage = "speeches";
    s.publicLog = s.publicLog.filter((e) => !(e.type === "nomination" && e.day === 3));
  });
  assert.equal(none.center.main, "Выставлений нет");
  assert.equal(none.now, "Сейчас: речи.");
  const night = variant((s) => { s.phase.stage = "bestMove"; });
  assert.equal(night.center.main, "Лучший ход");
});

test("bestMove option head and input immutability", () => {
  const spot = loadDemoPublicSpot();
  spot.options[0].action = { type: "bestMove", targets: [1, 2, 3] };
  const before = structuredClone(spot);
  const v = toViewModel(spot);
  assert.equal(v.options[0].head, "ЛХ: 1, 2, 3");
  assert.deepEqual(spot, before);
  assert.equal(Object.isFrozen(v), true);
});
