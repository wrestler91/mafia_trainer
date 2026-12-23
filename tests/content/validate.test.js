import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadContent } from "../../scripts/lib/load-content.js";
import { compileValidators } from "../../scripts/lib/schema.js";
import { validateContent } from "../../scripts/lib/validate.js";
import { checkFirstDay, checkLifts, checkSpotIntegrity } from "../../scripts/lib/integrity.js";
import { loadDemoSpot } from "../helpers/fixtures.js";

const content = await loadContent();
const validators = compileValidators();
const demo = loadDemoSpot();
const demoPath = `spots/peaceful/popil-3/${demo.id}.json`;
const ctx = {
  relPath: demoPath,
  topics: content.topics,
  tags: content.tags,
  rulesets: new Map([...content.rulesets].map(([id, v]) => [id, v.data])),
};

function codesOf(spot, overrides = {}) {
  return checkSpotIntegrity(spot, { ...ctx, ...overrides }).map((i) => i.code);
}

function mutated(change) {
  const spot = structuredClone(demo);
  change(spot);
  return spot;
}

test("real content has zero validation errors", () => {
  assert.deepEqual(validateContent(content, validators), []);
});

const DEFECTS = [
  ["LOCATION", "wrong folder", () => demo, { relPath: "spots/peaceful/vote/peaceful-popil-3-001.json" }],
  ["UNKNOWN_TOPIC", "unknown topic", (s) => { s.topic = "nope"; }],
  ["UNKNOWN_RULESET", "unknown ruleset", (s) => { s.ruleset = "xyz"; }],
  ["SEAT_ORDER", "seat numbering gap", (s) => { s.seats[4].n = 6; }],
  ["HERO_NOT_ALIVE", "hero not alive", (s) => { s.seats[3].status = "killed"; }],
  ["FOULS_NOT_REMOVED", "alive seat with 4 fouls", (s) => { s.seats[0].fouls = 4; }],
  ["ELIM_MISSING_EVENT", "killed seat without event", (s) => { s.publicLog = s.publicLog.filter((e) => !(e.type === "killed" && e.night === 2)); }],
  ["ELIM_ALREADY_OUT", "killing an eliminated seat", (s) => { s.publicLog.splice(s.publicLog.findIndex((e) => e.type === "killed" && e.night === 2) + 1, 0, { type: "killed", night: 2, seat: 8 }); }],
  ["LOG_FUTURE", "event after phase", (s) => { s.publicLog.push({ type: "killed", night: 5, seat: 1 }); }],
  ["LOG_ORDER", "vote before nomination on the same day", (s) => {
    const i = s.publicLog.findIndex((e) => e.type === "vote" && e.day === 1);
    const [v] = s.publicLog.splice(i, 1);
    s.publicLog.unshift(v);
  }],
  ["UNKNOWN_TAG", "unknown tag", (s) => { s.speechTags[0].tag = "bogus"; }],
  ["TAG_ARGS", "tag with wrong arg count", (s) => { s.speechTags[1].args = [9, 3]; }],
  ["OPTION_NOT_NOMINATED", "vote target not nominated today", (s) => { s.options[0].action.target = 1; }],
  ["OPTION_TARGET_OUT", "vote target dead", (s) => { s.options[0].action.target = 8; }],
  ["OPTION_ACTION_TYPE", "nominate action in vote question", (s) => { s.options[0].action.type = "nominate"; }],
  ["OPTION_KEYS", "non sequential keys", (s) => { s.options[2].key = "D"; s.evaluation[2].key = "D"; }],
  ["EVAL_KEYS", "missing evaluation for option C", (s) => { s.evaluation = s.evaluation.slice(0, 2); }],
  ["EVAL_KEYS", "extra evaluation key", (s) => { s.evaluation[2].key = "D"; }],
  ["EVAL_NO_BEST", "no best grade", (s) => { s.evaluation[1].grade = "ok"; }],
  ["HIDDEN_KNOWLEDGE", "peaceful with checks", (s) => { s.hiddenKnowledge = { checks: [{ night: 1, seat: 3, result: "red" }] }; }],
  ["HIDDEN_KNOWLEDGE", "sheriff checking himself", (s) => {
    s.hero.role = "sheriff";
    s.hiddenKnowledge = { checks: [{ night: 1, seat: 4, result: "red" }] };
  }],
  ["HIDDEN_KNOWLEDGE", "mafia with one partner", (s) => {
    s.hero.role = "mafia";
    s.hiddenKnowledge = { partners: [{ seat: 6, role: "mafia" }] };
  }],
  ["TRUE_ROLES", "three mafia", (s) => {
    s.trueRoles = [{ seat: 1, role: "mafia" }, { seat: 3, role: "mafia" }, { seat: 5, role: "mafia" }, { seat: 6, role: "don" }];
  }],
  ["FORMAT_VERSION", "wrong formatVersion", (s) => { s.formatVersion = 2; }],
  ["VOTER_OUT", "dead seat in ballots", (s) => { s.publicLog.find((e) => e.type === "vote" && e.day === 2).ballots[0].voters[0] = 8; }],
  ["VOTER_TWICE", "voter in two ballots", (s) => { s.publicLog.find((e) => e.type === "vote" && e.day === 2).ballots[1].voters.push(4); }],
  ["VOTER_MISSING", "alive seat missing from vote", (s) => { s.publicLog.find((e) => e.type === "vote" && e.day === 2).ballots[0].voters.pop(); }],
  ["BALLOT_NOT_NOMINATED", "ballot target not nominated", (s) => { s.publicLog.find((e) => e.type === "vote" && e.day === 2).ballots[0].target = 5; }],
  ["ACTOR_OUT", "nomination by dead seat", (s) => { s.publicLog.find((e) => e.type === "nomination" && e.day === 3).by = 7; }],
  ["BEST_MOVE_BY", "bestMove.by not killed that night", (s) => { s.publicLog.find((e) => e.type === "bestMove").by = 3; }],
  ["BEST_MOVE_TWICE", "two bestMove", (s) => {
    const i = s.publicLog.findIndex((e) => e.type === "bestMove");
    s.publicLog.splice(i, 0, structuredClone(s.publicLog[i]));
  }],
];

for (const [code, name, change, overrides] of DEFECTS) {
  test(`integrity reports ${code} for: ${name}`, () => {
    const spot = mutated(change);
    assert.ok(codesOf(spot, overrides).includes(code), `expected ${code}, got ${codesOf(spot, overrides)}`);
  });
}

test("a second vote event on the same day is legal", () => {
  const spot = mutated((s) => {
    s.phase.stage = "vote";
    s.publicLog.push({ type: "vote", day: 3, ballots: [{ target: 9, voters: [1, 3, 4] }, { target: 6, voters: [5, 6, 9] }] });
    s.options = s.options.filter((o) => o.action.target !== 3);
    s.evaluation = s.evaluation.filter((e) => e.key !== "C");
  });
  assert.deepEqual(codesOf(spot), []);
});

test("demo spot passes integrity unchanged", () => {
  assert.deepEqual(codesOf(demo), []);
});

test("schema rejects unknown fields, difficulty 4 and bad grades", () => {
  const cases = [
    (s) => { s.extra = 1; },
    (s) => { s.difficulty = 4; },
    (s) => { s.evaluation[0].grade = "great"; },
  ];
  for (const change of cases) {
    const spot = mutated(change);
    assert.equal(validators.spot(spot), false);
  }
});

test("discriminator gives one schema error for a malformed vote event", () => {
  const spot = mutated((s) => { s.publicLog[2] = { type: "vote", day: 1 }; });
  assert.equal(validators.spot(spot), false);
  const errors = validators.spot.errors.filter((e) => e.instancePath.startsWith("/publicLog/2"));
  assert.equal(errors.length, 1);
});

test("duplicate ids across files are reported", () => {
  const dup = { ...content, spots: [...content.spots, { ...content.spots[0], relPath: "spots/peaceful/popil-3/copy.json" }] };
  const codes = validateContent(dup, validators).map((e) => e.code);
  assert.ok(codes.includes("DUPLICATE_ID"));
});

test("loader reports JSON_PARSE and UNEXPECTED_FILE without throwing", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mt-content-"));
  try {
    await fs.mkdir(path.join(dir, "spots/peaceful/popil-3"), { recursive: true });
    await fs.writeFile(path.join(dir, "spots/peaceful/popil-3/bad.json"), "{ not json");
    await fs.writeFile(path.join(dir, "spots/peaceful/x.json"), "{}");
    await fs.writeFile(path.join(dir, "topics.json"), "{}");
    await fs.writeFile(path.join(dir, "tags.json"), "{}");
    const loaded = await loadContent(dir);
    const codes = loaded.errors.map((e) => e.code);
    assert.ok(codes.includes("JSON_PARSE"));
    assert.ok(codes.includes("UNEXPECTED_FILE"));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("tag template without placeholder is reported", () => {
  const bad = structuredClone(content.tags);
  bad.tags.find((t) => t.id === "defends").text = "Защищает";
  const codes = validateContent({ ...content, tags: bad }, validators).map((e) => e.code);
  assert.ok(codes.includes("TAG_TEMPLATE"));
});

const SPLIT = { type: "split", day: 1, seats: [1, 5], decidedBy: 1 };
const firstDayCodes = (dayOne, phase = { period: "day", number: 2, stage: "speeches" }) =>
  checkFirstDay({ phase, publicLog: dayOne }).map((i) => i.code);

test("first day passes with one split of seat 1", () => {
  assert.deepEqual(firstDayCodes([SPLIT]), []);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, decidedBy: 10 }, { type: "killed", night: 1, seat: 2 }]), []);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, seats: [1, 10] }]), []);
});

test("first day reports a missing, doubled or wrong split", () => {
  assert.deepEqual(firstDayCodes([]), ["FIRST_DAY_SPLIT"]);
  assert.deepEqual(firstDayCodes([SPLIT, SPLIT]), ["FIRST_DAY_SPLIT"]);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, seats: [5, 9] }]), ["FIRST_DAY_SPLIT"]);
  assert.deepEqual(firstDayCodes([SPLIT, { type: "nomination", day: 1, by: 1, target: 5 }]), ["FIRST_DAY_SPLIT"]);
});

const SIX = [2, 3, 4, 5, 6, 7];
const lifted = (seat) => ({ type: "eliminated", day: 1, seat, how: "voted" });

test("first day allows both split seats to be voted out together", () => {
  assert.deepEqual(firstDayCodes([{ ...SPLIT, liftVoters: SIX }, ...SPLIT.seats.map(lifted)]), []);
  assert.deepEqual(firstDayCodes([SPLIT, lifted(SPLIT.seats[0])]), ["FIRST_DAY_SPLIT"]);
  const [a] = SPLIT.seats;
  assert.deepEqual(firstDayCodes([SPLIT, lifted(a), lifted(a)]), ["FIRST_DAY_SPLIT"]);
  assert.deepEqual(firstDayCodes([SPLIT, ...SPLIT.seats.map((s) => ({ ...lifted(s), how: "removed" }))]), ["FIRST_DAY_SPLIT"]);
});

test("lift votes must agree with the outcome: more than half leave, otherwise both stay", () => {
  const left = SPLIT.seats.map(lifted);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, liftVoters: [4, 5, 7] }]), []);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, liftVoters: SIX }]), ["FIRST_DAY_LIFT"]);
  assert.deepEqual(firstDayCodes([SPLIT, ...left]), ["FIRST_DAY_LIFT"]);
  assert.deepEqual(firstDayCodes([{ ...SPLIT, liftVoters: SIX.slice(1) }, ...left]), ["FIRST_DAY_LIFT"]);
});

test("first day still in progress needs no split yet", () => {
  assert.deepEqual(firstDayCodes([], { period: "day", number: 1, stage: "speeches" }), []);
  assert.deepEqual(firstDayCodes([], { period: "night", number: 1, stage: "night" }), ["FIRST_DAY_SPLIT"]);
});

test("schema accepts a split only on day 1 and decided by seat 1 or 10", () => {
  const valid = (event) => validators.spot(mutated((s) => { s.publicLog.unshift(event); }));
  assert.equal(valid(SPLIT), true);
  assert.equal(valid({ ...SPLIT, day: 2 }), false);
  assert.equal(valid({ ...SPLIT, decidedBy: 4 }), false);
  assert.equal(valid({ ...SPLIT, seats: [1] }), false);
});

const TIE = [
  { target: 4, voters: [1, 3, 5, 6] },
  { target: 7, voters: [4, 7, 8, 9] },
];
const round = (ballots, extra = {}) => ({ type: "vote", day: 2, ballots, ...extra });
const gone = (seat) => ({ type: "eliminated", day: 2, seat, how: "voted" });
const firstNight = { type: "killed", night: 1, seat: 2 };
const LATER = { period: "day", number: 3, stage: "speeches" };
const liftCodes = (events, phase = LATER) => checkLifts({ phase, publicLog: [firstNight, ...events] }).map((i) => i.code);
const FIVE = [1, 3, 5, 8, 9];

test("lift after a repeated tie passes, fails or gets no votes", () => {
  assert.deepEqual(liftCodes([round(TIE), round(TIE, { liftVoters: FIVE }), gone(4), gone(7)]), []);
  assert.deepEqual(liftCodes([round(TIE), round(TIE, { liftVoters: FIVE.slice(1) })]), []);
  assert.deepEqual(liftCodes([round(TIE), round(TIE, { liftVoters: [] })]), []);
  assert.deepEqual(liftCodes([round(TIE), round(TIE)]), []);
});

test("a lift of three at nine is allowed", () => {
  const three = [
    { target: 4, voters: [1, 3, 5] },
    { target: 6, voters: [4, 6, 7] },
    { target: 7, voters: [8, 9, 10] },
  ];
  assert.deepEqual(liftCodes([round(three), round(three, { liftVoters: [] })]), []);
});

test("lift rule reports every contradiction", () => {
  const passed = round(TIE, { liftVoters: FIVE });
  assert.deepEqual(liftCodes([round(TIE), passed], { period: "day", number: 2, stage: "vote" }), ["LIFT_FUTURE"]);
  assert.deepEqual(liftCodes([passed, round(TIE)]), ["LIFT_NOT_LAST"]);
  assert.deepEqual(liftCodes([round(TIE, { liftVoters: [] })]), ["LIFT_WITHOUT_TIE"]);
  const leader = [{ target: 4, voters: [1, 3, 4] }, { target: 7, voters: [5] }];
  assert.deepEqual(liftCodes([round(TIE), round(leader, { liftVoters: [] })]), ["LIFT_WITHOUT_TIE"]);
  const other = [TIE[0], { target: 9, voters: [4, 7, 8, 9] }];
  assert.deepEqual(liftCodes([round(other), round(TIE, { liftVoters: [] })]), ["LIFT_WITHOUT_TIE"]);
  const living = [1, 3, 4, 5, 6, 7, 8, 9, 10];
  const table = living.map((n) => ({ target: n, voters: [n] }));
  assert.deepEqual(liftCodes([round(table), round(table, { liftVoters: [] })]), ["LIFT_WHOLE_TABLE"]);
  assert.deepEqual(liftCodes([round(TIE), round(TIE, { liftVoters: [2] })]), ["LIFT_VOTER_OUT"]);
  assert.deepEqual(liftCodes([round(TIE), passed]), ["LIFT_RESULT"]);
  assert.deepEqual(liftCodes([round(TIE), round(TIE, { liftVoters: [] }), gone(4), gone(7)]), ["LIFT_RESULT"]);
});

test("schema accepts lift votes on a vote, including none", () => {
  const valid = (liftVoters) =>
    validators.spot(mutated((s) => { s.publicLog.find((e) => e.type === "vote").liftVoters = liftVoters; }));
  assert.equal(valid([]), true);
  assert.equal(valid([1, 2]), true);
  assert.equal(valid([1, 1]), false);
});
