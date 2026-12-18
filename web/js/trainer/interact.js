// Интерактив спота: выбор варианта → «Ответить» → оверлей с разбором.
// Легенда скрывается (состояние в localStorage); колесо мыши листает протокол.
import { STORAGE_PREFIX } from "../config.js";
import { el } from "../ui/dom.js";
import { UI } from "../strings.js";
import { showLoadError } from "./render.js";

const LEGEND_KEY = STORAGE_PREFIX + "legend-hidden";
const WIDE_QUERY = "(min-width: 1100px) and (min-height: 640px)";
const NARROW_QUERY = "(max-width: 1359px)"; // на узких экранах легенда по умолчанию скрыта

const $ = (id) => document.getElementById(id);

function readLegendPref() {
  try {
    const stored = window.localStorage.getItem(LEGEND_KEY);
    if (stored !== null) { return stored === "1"; }
  } catch { /* без хранилища берём значение по умолчанию */ }
  return window.matchMedia(NARROW_QUERY).matches;
}

function writeLegendPref(hidden) {
  try { window.localStorage.setItem(LEGEND_KEY, hidden ? "1" : "0"); } catch { /* приватный режим */ }
}

function setLegendHidden(hidden, moveFocus, persist) {
  document.body.classList.toggle("legend-hidden", hidden);
  $("legend-hide").setAttribute("aria-expanded", String(!hidden));
  $("legend-show").setAttribute("aria-expanded", String(!hidden));
  if (persist) { writeLegendPref(hidden); }
  if (moveFocus) { $(hidden ? "legend-show" : "legend-hide").focus(); }
}

function initLegend() {
  $("legend-hide").addEventListener("click", () => setLegendHidden(true, true, true));
  $("legend-show").addEventListener("click", () => setLegendHidden(false, true, true));
  setLegendHidden(readLegendPref(), false, false);
}

function initWheel(dialog) {
  const log = $("log-scroll");
  const wide = window.matchMedia(WIDE_QUERY);
  document.addEventListener("wheel", (e) => {
    if (!wide.matches || dialog.open || e.ctrlKey || e.defaultPrevented) { return; }
    if (e.target.closest("#legend-scroll, #log-scroll")) { return; } // у них свой скролл
    log.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    e.preventDefault();
  }, { passive: false });
}

function renderAnalysis(model) {
  $("verdict-answer").textContent = model.answerHead;
  const grade = $("verdict-grade");
  grade.className = `grade grade--${model.grade}`;
  grade.textContent = model.gradeLabel;

  $("evals").replaceChildren(...model.rows.map((row) => {
    const li = el("li", "eval");
    li.style.setProperty("--grade-color", `var(--grade-${row.grade})`);
    const head = el("b", "", `${row.key} · ${row.head}`);
    const badge = el("span", `grade grade--${row.grade}`, row.gradeLabel);
    li.append(head, el("span"), badge);
    if (row.comment) { li.appendChild(el("p", "eval__comment", row.comment)); }
    return li;
  }));

  $("explain").replaceChildren(...model.explanation.flatMap((b) => [el("h3", "", b.heading), el("p", "", b.text)]));

  const roles = $("true-roles");
  roles.hidden = model.trueRoles === null;
  $("true-roles-list").replaceChildren(...(model.trueRoles ?? []).map((t) => el("li", "", `${t.seat} — ${t.roleLabel}`)));
}

export function initInteraction({ view, onAnswer }) {
  const options = Array.from(document.querySelectorAll(".option"));
  const submit = $("submit");
  const reopen = $("reopen");
  const dialog = $("analysis");
  const keys = new Set(view.options.map((o) => o.key));
  let selected = null;
  let answered = false;

  function select(option) {
    if (answered) { return; }
    selected = option;
    options.forEach((o) => o.setAttribute("aria-pressed", String(o === option)));
    submit.disabled = false;
  }

  function openAnalysis() {
    if (!dialog.open) { dialog.showModal(); }
  }

  function markOptions(model) {
    options.forEach((o) => {
      const row = model.rows.find((r) => r.key === o.dataset.key);
      o.classList.add("option--answered");
      o.setAttribute("aria-disabled", "true");
      o.classList.toggle("option--best", model.bestKeys.includes(o.dataset.key));
      const grade = o.querySelector(".option__grade");
      grade.className = `option__grade grade grade--${row.grade}`;
      grade.textContent = row.gradeLabel;
    });
  }

  async function answer() {
    if (!selected || answered) { return; }
    submit.disabled = true;
    let model;
    try {
      model = await onAnswer(selected.dataset.key);
    } catch (err) {
      console.error(err);
      showLoadError(err?.name === "DataError" ? err.message : UI.generic);
      submit.disabled = false;
      return;
    }
    answered = true;
    markOptions(model);
    submit.hidden = true;
    reopen.hidden = false;
    renderAnalysis(model);
    openAnalysis();
  }

  function reset() {
    answered = false;
    selected = null;
    options.forEach((o) => {
      o.classList.remove("option--answered", "option--best");
      o.removeAttribute("aria-disabled");
      o.setAttribute("aria-pressed", "false");
      const grade = o.querySelector(".option__grade");
      grade.className = "option__grade";
      grade.textContent = "";
    });
    submit.hidden = false;
    submit.disabled = true;
    reopen.hidden = true;
    dialog.close();
    options[0].focus();
  }

  options.forEach((o) => o.addEventListener("click", () => select(o)));
  submit.addEventListener("click", answer);
  reopen.addEventListener("click", openAnalysis);
  $("reset").addEventListener("click", reset);
  const closeDialog = () => { dialog.close(); reopen.focus(); };
  $("analysis-close").addEventListener("click", closeDialog);
  $("analysis-x").addEventListener("click", closeDialog);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) { dialog.close(); } });

  // Горячие клавиши: A/B/C… — выбор, Enter — ответить
  document.addEventListener("keydown", (e) => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) { return; }
    const key = e.key.toUpperCase();
    const option = keys.has(key) ? options.find((o) => o.dataset.key === key) : null;
    if (option) { select(option); return; }
    if (e.key === "Enter" && selected && !answered && document.activeElement === document.body) { answer(); }
  });

  initLegend();
  initWheel(dialog);
}
