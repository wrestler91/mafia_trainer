import { UI, format } from "../strings.js";
import { el } from "../ui/dom.js";

const $ = (id) => document.getElementById(id);

const MARK_TEXT = {
  order: (m) => `В${m.n}`,
  black: (m) => `ч·${m.n}`,
  red: (m) => `к·${m.n}`,
  lh: () => "ЛХ",
};
const ROLE_BADGE = { mafia: "М", don: "Дон", red: "к", black: "ч", sheriff: "Ш" };
const ROLE_NAME = { mafia: "мафия", don: "дон", red: "проверен: красный", black: "проверен: чёрный", sheriff: "проверен: шериф" };
const DIFFICULTY_LEVELS = 3;

export function renderHeader(view, progress) {
  $("topic-role").textContent = view.roleLabel;
  $("topic-title").textContent = view.topic.title;
  $("chip-ruleset").textContent = view.rulesetTitle;
  $("chip-phase").textContent = view.phaseLabel;
  $("chip-layer").textContent = view.layerLabel;
  $("chip-critical").hidden = !view.criticalRound;
  const dots = $("difficulty-dots");
  dots.setAttribute("aria-label", `${view.difficulty} из ${DIFFICULTY_LEVELS}`);
  dots.replaceChildren(...Array.from({ length: DIFFICULTY_LEVELS }, (_, i) => el("i", i < view.difficulty ? "" : "is-off")));
  document.title = `${view.roleLabel} · ${view.topic.title} · Мафия-тренажёр`;
  if (progress) {
    $("progress-wrap").hidden = false;
    $("progress-text").textContent = format(UI.progress, { i: progress.current, n: progress.total });
    const bar = $("progress-bar");
    bar.style.setProperty("--p", String(Math.round((progress.current / progress.total) * 100)));
    bar.setAttribute("aria-valuenow", String(progress.current));
    bar.setAttribute("aria-valuemax", String(progress.total));
  }
}

export function applyRole(view) {
  $("role-chip").textContent = `${view.roleLabel}, №${view.heroSeat}`;
  $("role-box").textContent = view.roleBox;
  document.querySelectorAll("[data-for]").forEach((item) => {
    item.hidden = !item.dataset.for.split(" ").includes(view.heroRole);
  });
}

function seatLabel(seat) {
  const parts = [`Игрок ${seat.n}`];
  if (seat.me) { parts.push("это вы"); }
  if (seat.out) { parts.push(seat.note); }
  if (seat.known) { parts.push(ROLE_NAME[seat.known]); }
  if (seat.sheriff) { parts.push("заявил шерифом"); }
  if (seat.focus) { parts.push("в попиле"); }
  return parts.join(", ");
}

function seatClasses(seat) {
  const classes = ["seat"];
  if (seat.me) { classes.push("seat--me"); }
  if (seat.out) { classes.push(`seat--${seat.out}`); }
  if (seat.sheriff) { classes.push("seat--sheriff"); }
  if (seat.known === "red" || seat.known === "sheriff") { classes.push("seat--red"); }
  if (["black", "mafia", "don"].includes(seat.known)) { classes.push("seat--black"); }
  if (seat.known === "don") { classes.push("seat--don"); }
  if (seat.focus) { classes.push("seat--focus"); }
  return classes.join(" ");
}

function renderCircle(seat) {
  const circle = el("div", seatClasses(seat));
  circle.setAttribute("role", "img");
  circle.setAttribute("aria-label", seatLabel(seat));
  circle.appendChild(document.createTextNode(String(seat.n)));
  if (seat.sheriff) { circle.appendChild(el("span", "mark mark--sheriff", "Ш")); }
  if (seat.me) { circle.appendChild(el("span", "seat__you", "ВЫ")); }
  if (seat.known) { circle.appendChild(el("i", `seat__role seat__role--${seat.known}`, ROLE_BADGE[seat.known])); }
  return circle;
}

function renderUnder(seat) {
  const under = el("div", "pos__under");
  if (seat.fouls) {
    const dots = el("span", "dots");
    dots.setAttribute("role", "img");
    dots.setAttribute("aria-label", `Фолов: ${seat.fouls}`);
    for (let i = 0; i < seat.fouls; i += 1) { dots.appendChild(el("i")); }
    under.appendChild(dots);
  }
  if (seat.marks.length > 0) {
    const marks = el("span", "pos__marks");
    seat.marks.forEach((m) => marks.appendChild(el("span", `mark mark--${m.kind}`, MARK_TEXT[m.kind](m))));
    under.appendChild(marks);
  }
  if (seat.note) { under.appendChild(el("span", "pos__note", seat.note)); }
  return under;
}

function renderSeat(seat) {
  const pos = el("div", "pos" + (seat.out ? " pos--out" : "") + (seat.me ? " pos--me" : ""));
  pos.style.setProperty("--i", String(seat.n - 1));
  pos.appendChild(renderCircle(seat));
  const under = renderUnder(seat);
  if (under.childNodes.length > 0) { pos.appendChild(under); }
  return pos;
}

export function renderBoard(view) {
  const board = $("board");
  board.style.setProperty("--hero", String(view.heroSeat - 1));
  board.setAttribute("aria-label", `Стол. Вы — игрок ${view.heroSeat}. ${view.center.main}. ${view.center.sub}.`);
  const felt = el("div", "felt");
  felt.append(el("span", "felt__kicker", view.center.kicker), el("p", "felt__main", view.center.main), el("p", "felt__sub", view.center.sub));
  board.replaceChildren(felt, ...view.seats.map(renderSeat));
}

export function renderQuestion(view) {
  $("q-title").textContent = view.question.text;
  const hint = $("q-hint");
  hint.textContent = view.question.hint ?? "";
  hint.hidden = view.question.hint === null;
  const order = $("order");
  order.textContent = format(UI.nominationOrder, { list: view.order.join(", ") });
  order.hidden = view.order.length === 0;
}

export function renderOptions(view) {
  const root = $("options");
  root.replaceChildren(...view.options.map((opt) => {
    const button = el("button", "option");
    button.type = "button";
    button.dataset.key = opt.key;
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-keyshortcuts", opt.key);
    const head = el("span", "option__head");
    head.append(el("span", "option__key", opt.key), el("span", "", opt.head));
    button.append(head, el("span", "option__sub", opt.text), el("span", "option__grade"));
    return button;
  }));
}

export function renderProtocol(view) {
  const title = $("log-title");
  const spotNumber = /(\d+)$/.exec(view.id)?.[1];
  title.textContent = spotNumber ? format(UI.protocolSpot, { n: Number(spotNumber) }) : UI.protocolTitle;
  title.title = view.id;
  const root = $("log-scroll");
  const blocks = view.protocol.flatMap((block) => {
    const dl = el("dl", "log");
    block.rows.forEach((row) => dl.append(el("dt", "", row.label), el("dd", row.isResult ? "is-result" : "", row.text)));
    return [el("p", "log-day" + (block.isDay ? " log-day--day" : ""), block.title), dl];
  });
  const now = el("p", "log__now", view.now);
  now.id = "log-now";
  root.replaceChildren(...blocks, now);
}

export function showLoadError(message, skipHref = null) {
  $("load-error").textContent = message;
  $("load-error-box").hidden = false;
  const skip = $("skip");
  skip.hidden = skipHref === null;
  if (skipHref !== null) { skip.setAttribute("href", skipHref); }
}
