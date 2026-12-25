import { MAX_FOULS, SEAT_COUNT, SPOT_FORMAT_VERSION, TARGET_ACTIONS } from "../../web/js/spot/format.js";

const issue = (code, message) => ({ code, message });
const ALL_SEATS = Array.from({ length: SEAT_COUNT }, (_, i) => i + 1);
// Порядок внутри дня: выставление → голосование → итог
const SUB_ORDER = { nomination: 1, vote: 2, split: 2, eliminated: 3 };
const FIRST_SEAT = 1;
// Больше половины голосов
const majorityOf = (count) => Math.floor(count / 2) + 1;
// Подъём в день 1: пара уходит, только если за это больше половины стола
const LIFT_MAJORITY = majorityOf(SEAT_COUNT);

const eventsOf = (spot, type) => spot.publicLog.filter((e) => e.type === type);
const lastPlayedNight = (spot) => (spot.phase.period === "night" ? spot.phase.number : spot.phase.number - 1);

// Хронологический ключ события: день N < ночь N < день N+1
function eventKey(event) {
  if (event.day !== undefined) {
    return event.day * 2 * 10 + (SUB_ORDER[event.type] ?? 0);
  }
  return event.night * 2 * 10 + 11;
}

// Проигрывает лог один раз: для каждого события — множество живых мест до него
export function timeline(spot) {
  const out = new Set();
  return spot.publicLog.map((event) => {
    const aliveBefore = new Set(ALL_SEATS.filter((n) => !out.has(n)));
    if (event.type === "killed" || event.type === "eliminated") {
      out.add(event.seat);
    }
    return { event, aliveBefore };
  });
}

// Живые места в начале дня N (до его итогов)
function aliveAtDayStart(spot, day) {
  const out = new Set();
  for (const e of spot.publicLog) {
    const gone = (e.type === "eliminated" && e.day < day) || (e.type === "killed" && e.night < day);
    if (gone) {
      out.add(e.seat);
    }
  }
  return new Set(ALL_SEATS.filter((n) => !out.has(n)));
}

export function checkLocation(spot, ctx) {
  const expected = `spots/${spot.hero.role}/${spot.topic}/${spot.id}.json`;
  return ctx.relPath === expected ? [] : [issue("LOCATION", `Файл должен лежать в ${expected}`)];
}

export function checkTopic(spot, ctx) {
  const known = ctx.topics.topics.some((t) => t.role === spot.hero.role && t.slug === spot.topic);
  return known ? [] : [issue("UNKNOWN_TOPIC", `Тема ${spot.hero.role}/${spot.topic} не найдена в topics.json`)];
}

export function checkRuleset(spot, ctx) {
  return ctx.rulesets.has(spot.ruleset) ? [] : [issue("UNKNOWN_RULESET", `Регламент ${spot.ruleset} не найден`)];
}

export function checkSeats(spot) {
  const issues = [];
  spot.seats.forEach((s, i) => {
    if (s.n !== i + 1) {
      issues.push(issue("SEAT_ORDER", `seats[${i}].n должен быть ${i + 1}`));
    }
    const fouls = s.fouls ?? 0;
    if (fouls >= MAX_FOULS && s.status !== "removed") {
      issues.push(issue("FOULS_NOT_REMOVED", `Место ${s.n}: ${MAX_FOULS} фола — статус должен быть removed`));
    }
  });
  const hero = spot.seats.find((s) => s.n === spot.hero.seat);
  if (hero?.status !== "alive") {
    issues.push(issue("HERO_NOT_ALIVE", "Место героя должно быть alive"));
  }
  return issues;
}

const STATUS_BY_EVENT = { killed: "killed", voted: "voted", removed: "removed" };

function eventStatus(e) {
  return e.type === "killed" ? STATUS_BY_EVENT.killed : STATUS_BY_EVENT[e.how];
}

export function checkEliminations(spot) {
  const issues = [];
  const outEvents = spot.publicLog.filter((e) => e.type === "killed" || e.type === "eliminated");
  for (const seat of spot.seats) {
    const matching = outEvents.filter((e) => e.seat === seat.n);
    if (seat.status === "alive" && matching.length > 0) {
      issues.push(issue("ELIM_EXTRA_EVENT", `Место ${seat.n} живо, но выбывает в логе`));
    } else if (seat.status !== "alive" && matching.length === 0) {
      issues.push(issue("ELIM_MISSING_EVENT", `Место ${seat.n} выбыло, но события в логе нет`));
    } else if (seat.status !== "alive" && (matching.length > 1 || eventStatus(matching[0]) !== seat.status)) {
      issues.push(issue("ELIM_EXTRA_EVENT", `Место ${seat.n}: событие выбытия не совпадает со статусом`));
    }
  }
  for (const { event, aliveBefore } of timeline(spot)) {
    if ((event.type === "killed" || event.type === "eliminated") && !aliveBefore.has(event.seat)) {
      issues.push(issue("ELIM_ALREADY_OUT", `Место ${event.seat} уже выбыло к этому моменту`));
    }
  }
  return issues;
}

export function checkLogOrder(spot) {
  const issues = [];
  const { period, number, stage } = spot.phase;
  const maxNight = lastPlayedNight(spot);
  let prev = 0;
  for (const e of spot.publicLog) {
    const future = e.day !== undefined ? e.day > number : e.night > maxNight;
    const key = eventKey(e);
    if (future || (period === "day" && e.day === number && stageForbids(stage, e.type))) {
      issues.push(issue("LOG_FUTURE", `Событие ${e.type} позже текущей фазы`));
    } else if (key < prev) {
      issues.push(issue("LOG_ORDER", `Событие ${e.type} нарушает хронологию`));
    }
    prev = Math.max(prev, key);
  }
  for (const t of spot.speechTags) {
    if (t.day > number) {
      issues.push(issue("LOG_FUTURE", `Тег речи дня ${t.day} позже текущей фазы`));
    }
  }
  return issues;
}

// В текущий день ещё не могло быть событий, которые идут после текущей стадии
function stageForbids(stage, type) {
  if (stage === "speeches" || stage === "nomination") {
    return type === "vote" || type === "split" || type === "eliminated";
  }
  return stage === "vote" && type === "eliminated";
}

export function checkTags(spot, ctx) {
  const byId = new Map(ctx.tags.tags.map((t) => [t.id, t]));
  const issues = [];
  for (const t of spot.speechTags) {
    const def = byId.get(t.tag);
    if (!def) {
      issues.push(issue("UNKNOWN_TAG", `Неизвестный тег ${t.tag}`));
      continue;
    }
    const count = t.args?.length ?? 0;
    const ok = def.args === "none" ? count === 0 : def.args === "seat" ? count === 1 : def.args === "pair" ? count === 2 : count >= 1;
    if (!ok) {
      issues.push(issue("TAG_ARGS", `Тег ${t.tag}: неверное число аргументов (${count})`));
    }
  }
  return issues;
}

const nominatedOnDay = (spot, day) => eventsOf(spot, "nomination").filter((e) => e.day === day).map((e) => e.target);

export function checkOptions(spot) {
  const issues = [];
  const alive = new Set(spot.seats.filter((s) => s.status === "alive").map((s) => s.n));
  const nominated = nominatedOnDay(spot, spot.phase.number);
  spot.options.forEach((opt, i) => {
    if (opt.key !== "ABCDE"[i]) {
      issues.push(issue("OPTION_KEYS", `Ключи вариантов должны идти подряд с A (позиция ${i + 1})`));
    }
    const a = opt.action;
    if (a.type !== spot.question.type) {
      issues.push(issue("OPTION_ACTION_TYPE", `Вариант ${opt.key}: действие ${a.type} не подходит вопросу ${spot.question.type}`));
    }
    const targets = a.type === "bestMove" ? a.targets : TARGET_ACTIONS.includes(a.type) ? [a.target] : [];
    if (a.type !== "check" && targets.some((t) => !alive.has(t))) {
      issues.push(issue("OPTION_TARGET_OUT", `Вариант ${opt.key}: цель не в игре`));
    }
    if (spot.question.type === "vote" && a.type === "vote" && !nominated.includes(a.target)) {
      issues.push(issue("OPTION_NOT_NOMINATED", `Вариант ${opt.key}: цель не выставлена в этот день`));
    }
  });
  return issues;
}

export function checkEvaluation(spot) {
  const optKeys = spot.options.map((o) => o.key).sort();
  const evalKeys = spot.evaluation.map((e) => e.key).sort();
  const issues = [];
  if (JSON.stringify(optKeys) !== JSON.stringify(evalKeys)) {
    issues.push(issue("EVAL_KEYS", "Ключи evaluation должны совпадать с ключами options"));
  }
  if (!spot.evaluation.some((e) => e.grade === "best")) {
    issues.push(issue("EVAL_NO_BEST", "Нужна хотя бы одна оценка best"));
  }
  return issues;
}

function hiddenShape(spot) {
  const hk = spot.hiddenKnowledge;
  const checks = hk.checks ?? [];
  const partners = hk.partners ?? [];
  const partnerRoles = partners.map((p) => p.role).sort().join(",");
  const checkResults = (set) => checks.every((c) => set.includes(c.result));
  switch (spot.hero.role) {
    case "peaceful": return Object.keys(hk).length === 0;
    case "sheriff": return partners.length === 0 && checkResults(["red", "black"]);
    case "mafia": return checks.length === 0 && partnerRoles === "don,mafia";
    case "don": return partnerRoles === "mafia,mafia" && checkResults(["sheriff", "notSheriff"]);
    default: return false;
  }
}

export function checkHiddenKnowledge(spot) {
  const checks = spot.hiddenKnowledge.checks ?? [];
  const partners = spot.hiddenKnowledge.partners ?? [];
  const seen = new Set();
  let ok = hiddenShape(spot) && partners.every((p) => p.seat !== spot.hero.seat);
  for (const c of checks) {
    ok = ok && c.seat !== spot.hero.seat && c.night <= lastPlayedNight(spot) && !seen.has(c.seat);
    seen.add(c.seat);
  }
  return ok ? [] : [issue("HIDDEN_KNOWLEDGE", `hiddenKnowledge не соответствует роли ${spot.hero.role}`)];
}

function trueRolesConsistent(spot) {
  const roleAt = new Map(spot.trueRoles.map((t) => [t.seat, t.role]));
  const heroTrue = roleAt.get(spot.hero.seat);
  const heroOk = spot.hero.role === "peaceful" ? heroTrue === undefined : heroTrue === spot.hero.role;
  const partnersOk = (spot.hiddenKnowledge.partners ?? []).every((p) => roleAt.get(p.seat) === p.role);
  const black = (n) => roleAt.get(n) === "mafia" || roleAt.get(n) === "don";
  const checksOk = (spot.hiddenKnowledge.checks ?? []).every((c) => {
    if (c.result === "red") { return !black(c.seat); }
    if (c.result === "black") { return black(c.seat); }
    return (c.result === "sheriff") === (roleAt.get(c.seat) === "sheriff");
  });
  return heroOk && partnersOk && checksOk;
}

export function checkTrueRoles(spot) {
  if (!spot.trueRoles) {
    return [];
  }
  const count = (role) => spot.trueRoles.filter((t) => t.role === role).length;
  const uniqueSeats = new Set(spot.trueRoles.map((t) => t.seat)).size === spot.trueRoles.length;
  const ok = count("mafia") === 2 && count("don") === 1 && count("sheriff") <= 1 && uniqueSeats && trueRolesConsistent(spot);
  return ok ? [] : [issue("TRUE_ROLES", "trueRoles противоречит составу или скрытому знанию")];
}

export function checkFormatVersion(spot) {
  return spot.formatVersion === SPOT_FORMAT_VERSION ? [] : [issue("FORMAT_VERSION", `Ожидается formatVersion ${SPOT_FORMAT_VERSION}`)];
}

export function checkVotes(spot) {
  const issues = [];
  for (const { event, aliveBefore } of timeline(spot)) {
    if (event.type !== "vote") {
      continue;
    }
    const nominated = nominatedOnDay(spot, event.day);
    const counts = new Map();
    for (const ballot of event.ballots) {
      if (!nominated.includes(ballot.target)) {
        issues.push(issue("BALLOT_NOT_NOMINATED", `День ${event.day}: ${ballot.target} не выставлен`));
      }
      for (const v of ballot.voters) {
        counts.set(v, (counts.get(v) ?? 0) + 1);
        if (!aliveBefore.has(v)) {
          issues.push(issue("VOTER_OUT", `День ${event.day}: голосует выбывший ${v}`));
        }
      }
    }
    if ([...counts.values()].some((c) => c > 1)) {
      issues.push(issue("VOTER_TWICE", `День ${event.day}: место голосует дважды`));
    }
    if ([...aliveBefore].some((n) => !counts.has(n))) {
      issues.push(issue("VOTER_MISSING", `День ${event.day}: в протоколе не все живые голоса`));
    }
  }
  return issues;
}

function leaders(ballots) {
  const top = Math.max(...ballots.map((b) => b.voters.length));
  return ballots.filter((b) => b.voters.length === top).map((b) => b.target);
}

const sameSeats = (a, b) => a.length === b.length && a.every((seat) => b.includes(seat));

function liftIssues(spot, event) {
  const fail = (code, text) => issue(code, `День ${event.day}: ${text}`);
  if (spot.phase.period === "day" && event.day === spot.phase.number) {
    return [fail("LIFT_FUTURE", "подъём текущего дня ещё не голосовали")];
  }
  const rounds = eventsOf(spot, "vote").filter((e) => e.day === event.day);
  const index = rounds.indexOf(event);
  if (index !== rounds.length - 1) {
    return [fail("LIFT_NOT_LAST", "liftVoters пишутся в последнем голосовании дня")];
  }
  const tied = leaders(event.ballots);
  if (index === 0 || tied.length < 2 || !sameSeats(tied, leaders(rounds[index - 1].ballots))) {
    return [fail("LIFT_WITHOUT_TIE", "подъём возможен только после повторного равенства тех же кандидатов")];
  }
  const living = aliveAtDayStart(spot, event.day);
  const issues = [];
  if (tied.length === living.size) {
    issues.push(fail("LIFT_WHOLE_TABLE", "подъём всего стола не проводится"));
  }
  if (event.liftVoters.some((v) => !living.has(v))) {
    issues.push(fail("LIFT_VOTER_OUT", "за подъём голосует выбывший"));
  }
  const left = spot.publicLog
    .filter((e) => e.type === "eliminated" && e.how === "voted" && e.day === event.day)
    .map((e) => e.seat);
  const needed = majorityOf(living.size);
  if (!sameSeats(left, event.liftVoters.length >= needed ? tied : [])) {
    issues.push(fail("LIFT_RESULT", `поделившие уходят все вместе, только если за подъём не меньше ${needed} голосов`));
  }
  return issues;
}

// Подъём в день 2 и позже: проверяется только там, где записаны liftVoters
export function checkLifts(spot) {
  return eventsOf(spot, "vote")
    .filter((e) => e.liftVoters !== undefined)
    .flatMap((e) => liftIssues(spot, e));
}

export function checkActors(spot) {
  const issues = [];
  for (const { event, aliveBefore } of timeline(spot)) {
    if (event.type === "nomination" && !(aliveBefore.has(event.by) && aliveBefore.has(event.target))) {
      issues.push(issue("ACTOR_OUT", `День ${event.day}: выставление с участием выбывшего места`));
    }
  }
  for (const t of spot.speechTags) {
    // убитый ночью говорит прощальную речь на следующий день
    const farewell = eventsOf(spot, "killed").some((k) => k.night === t.day - 1 && k.seat === t.speaker);
    if (!farewell && !aliveAtDayStart(spot, t.day).has(t.speaker)) {
      issues.push(issue("ACTOR_OUT", `День ${t.day}: говорит выбывший ${t.speaker}`));
    }
  }
  const best = eventsOf(spot, "bestMove");
  if (best.length > 1) {
    issues.push(issue("BEST_MOVE_TWICE", "Лучший ход может быть только один"));
  }
  for (const b of best) {
    const killed = eventsOf(spot, "killed").some((k) => k.night === b.night && k.seat === b.by);
    if (!killed) {
      issues.push(issue("BEST_MOVE_BY", `ЛХ ночи ${b.night}: называет не убитый этой ночью`));
    }
  }
  return issues;
}

// Подъём: после попила стол голосованием выводит обоих из пары
function liftsPair(split, events) {
  if (events.length === 0) {
    return true;
  }
  const voted = events.filter((e) => e.type === "eliminated" && e.how === "voted").map((e) => e.seat);
  return events.length === 2 && voted.length === 2 && split.seats.every((s) => voted.includes(s));
}

// Негласное правило первого дня: 1-й пилится с кем-то (в том числе с 10-м), оба остаются или оба подняты
export function checkFirstDay(spot) {
  const { period, number } = spot.phase;
  const events = spot.publicLog.filter((e) => e.day === 1);
  if (period === "day" && number === 1 && events.length === 0) {
    return [];
  }
  const [split, ...rest] = events;
  const ok = split?.type === "split" && split.seats.includes(FIRST_SEAT) && liftsPair(split, rest);
  if (!ok) {
    return [issue("FIRST_DAY_SPLIT", "В день 1 нужен split (1-й и ещё один игрок), после него — ничего или уход обоих")];
  }
  const votes = split.liftVoters?.length ?? 0;
  return (rest.length > 0) === (votes >= LIFT_MAJORITY)
    ? []
    : [issue("FIRST_DAY_LIFT", `Пара уходит, только если в liftVoters не меньше ${LIFT_MAJORITY} голосов`)];
}

export function checkUniqueIds(spots) {
  const seen = new Map();
  const issues = [];
  for (const { relPath, data } of spots) {
    if (seen.has(data.id)) {
      issues.push({ file: relPath, ...issue("DUPLICATE_ID", `id ${data.id} уже есть в ${seen.get(data.id)}`) });
    } else {
      seen.set(data.id, relPath);
    }
  }
  return issues;
}

const RULES = [checkLocation, checkTopic, checkRuleset, checkSeats, checkEliminations, checkLogOrder, checkTags, checkOptions, checkEvaluation, checkHiddenKnowledge, checkTrueRoles, checkFormatVersion, checkVotes, checkLifts, checkActors];

export function checkSpotIntegrity(spot, ctx) {
  return RULES.flatMap((rule) => rule(spot, ctx));
}

