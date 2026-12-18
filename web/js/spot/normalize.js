import { ACTION_HEAD, CENTER, LAYER_LABEL, NOW, PERIOD_LABEL, ROLE_BOX, ROLE_LABEL, SEAT_NOTE, STAGE_LABEL, format } from "../strings.js";
import { buildProtocol } from "./protocol.js";

const CENTER_JOIN = " · ";
const LIST_JOIN = ", ";

function seatOut(seat, spot) {
  if (seat.status === "alive") {
    return { out: null, note: null };
  }
  const event = spot.publicLog.find((e) => (e.type === "killed" || e.type === "eliminated") && e.seat === seat.n);
  const number = event.night ?? event.day;
  return { out: seat.status === "killed" ? "night" : "day", note: format(SEAT_NOTE[seat.status], { n: number }) };
}

function claims(spot) {
  return new Set(spot.speechTags.filter((t) => t.tag === "claim_sheriff").map((t) => t.speaker));
}

function addMark(marks, seat, mark) {
  const list = marks.get(seat) ?? [];
  const exists = list.some((m) => m.kind === mark.kind && m.n === mark.n);
  marks.set(seat, exists ? list : [...list, mark]);
}

function currentOrder(spot) {
  return spot.publicLog.filter((e) => e.type === "nomination" && e.day === spot.phase.number).map((e) => e.target);
}

function buildMarks(spot, order) {
  const marks = new Map();
  order.forEach((target, i) => addMark(marks, target, { kind: "order", n: i + 1 }));
  for (const t of spot.speechTags) {
    if (t.tag === "check_black" || t.tag === "check_red") {
      addMark(marks, t.args[0], { kind: t.tag === "check_black" ? "black" : "red", n: t.speaker });
    }
  }
  for (const e of spot.publicLog.filter((x) => x.type === "bestMove")) {
    e.seats.forEach((seat) => addMark(marks, seat, { kind: "lh" }));
  }
  return marks;
}

const CHECK_KNOWN = { red: "red", black: "black", sheriff: "sheriff", notSheriff: "red" };

function knownRoles(spot) {
  const known = new Map();
  const { checks = [], partners = [] } = spot.hiddenKnowledge;
  checks.forEach((c) => known.set(c.seat, CHECK_KNOWN[c.result]));
  partners.forEach((p) => known.set(p.seat, p.role));
  if (spot.hero.role === "mafia" || spot.hero.role === "don") {
    known.set(spot.hero.seat, spot.hero.role);
  }
  return known;
}

function buildCenter(spot, order, aliveCount) {
  const { period, number, stage } = spot.phase;
  const list = order.join(CENTER_JOIN);
  let main = STAGE_LABEL[stage];
  if (stage === "vote") {
    main = format(CENTER.vote, { list });
  } else if (stage === "nomination" || stage === "speeches") {
    main = order.length > 0 ? format(CENTER.nominated, { list }) : CENTER.noNominations;
  }
  return {
    kicker: `${PERIOD_LABEL[period]} ${number} · ${STAGE_LABEL[stage]}`,
    main,
    sub: format(CENTER.alive, { alive: aliveCount, total: spot.seats.length }),
  };
}

function buildNow(spot, order) {
  const stage = STAGE_LABEL[spot.phase.stage].toLowerCase();
  return order.length > 0
    ? format(NOW.withCandidates, { stage, list: order.join(LIST_JOIN) })
    : format(NOW.base, { stage });
}

function optionHead(action) {
  if (action.type === "free") {
    return action.label;
  }
  const params = action.type === "bestMove" ? { list: action.targets.join(LIST_JOIN) } : { seat: action.target };
  return format(ACTION_HEAD[action.type], params);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

export function toViewModel(spot) {
  const order = currentOrder(spot);
  const marks = buildMarks(spot, order);
  const known = knownRoles(spot);
  const sheriffs = claims(spot);
  const focus = new Set(spot.question.focusSeats ?? []);
  const seats = spot.seats.map((seat) => ({
    n: seat.n,
    ...seatOut(seat, spot),
    me: seat.n === spot.hero.seat,
    sheriff: sheriffs.has(seat.n),
    focus: focus.has(seat.n),
    fouls: seat.fouls ?? 0,
    marks: marks.get(seat.n) ?? [],
    known: known.get(seat.n) ?? null,
  }));
  const aliveCount = seats.filter((s) => !s.out).length;
  return deepFreeze({
    id: spot.id,
    version: spot.version,
    status: spot.status,
    heroSeat: spot.hero.seat,
    heroRole: spot.hero.role,
    roleLabel: ROLE_LABEL[spot.hero.role],
    roleBox: ROLE_BOX[spot.hero.role],
    topic: spot.topic,
    rulesetTitle: spot.ruleset.title,
    phaseLabel: `${PERIOD_LABEL[spot.phase.period]} ${spot.phase.number} · ${STAGE_LABEL[spot.phase.stage]}`,
    difficulty: spot.difficulty,
    layerLabel: LAYER_LABEL[spot.layer],
    criticalRound: spot.criticalRound === true,
    center: buildCenter(spot, order, aliveCount),
    seats,
    order,
    question: { text: spot.question.text, hint: spot.question.hint ?? null },
    options: spot.options.map((o) => ({ key: o.key, head: optionHead(o.action), text: o.text })),
    protocol: buildProtocol(spot),
    now: buildNow(spot, order),
  });
}

