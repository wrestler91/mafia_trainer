import { createHistory } from "../data/history.js";
import { DataError, createRepository } from "../data/repository.js";
import { ROLES } from "../spot/format.js";
import { ROLE_LABEL, UI, format } from "../strings.js";
import { el } from "../ui/dom.js";
import { MAX_SESSION } from "../config.js";
import { filterSpots, filtersToSearch, parseFilters, pickSession } from "./pick.js";

const $ = (id) => document.getElementById(id);
const DIFFICULTIES = [1, 2, 3];

function choice(type, name, value, label, checked) {
  const wrap = el("label", "select__choice");
  const input = el("input");
  input.type = type;
  input.name = name;
  input.value = String(value);
  input.checked = checked;
  wrap.append(input, el("span", "", label));
  return wrap;
}

function renderRoles(filters) {
  $("role-list").replaceChildren(...ROLES.map((r) => choice("radio", "role", r, ROLE_LABEL[r], r === filters.role)));
}

function renderTopics(filters, topics, index) {
  const own = topics.filter((t) => t.role === filters.role).sort((a, b) => a.order - b.order);
  const base = { role: filters.role, difficulties: filters.difficulties, includeDrafts: filters.preview };
  $("topic-list").replaceChildren(...own.map((t) => {
    const count = filterSpots(index, { ...base, topics: [t.slug] }).length;
    return choice("checkbox", "topic", t.slug, `${t.title} (${count})`, filters.topics.includes(t.slug));
  }));
}

function renderDifficulties(filters) {
  $("difficulty-list").replaceChildren(...DIFFICULTIES.map((d) => choice("checkbox", "difficulty", d, String(d), filters.difficulties.includes(d))));
}

function readFilters(preview) {
  const form = $("select-form");
  const checked = (name) => Array.from(form.querySelectorAll(`input[name="${name}"]:checked`)).map((i) => i.value);
  const rawCount = Number.parseInt($("count").value, 10);
  return parseFilters(new URLSearchParams({
    role: checked("role")[0] ?? "peaceful",
    topics: checked("topic").join(","),
    d: checked("difficulty").join(","),
    count: String(Number.isNaN(rawCount) ? "" : rawCount),
    ...(preview ? { preview: "1" } : {}),
  }).toString());
}

async function start() {
  const initial = parseFilters(location.search);
  const repo = createRepository();
  const [index, topics] = await Promise.all([repo.loadIndex(), repo.loadTopics()]);
  let filters = initial;
  $("count").value = String(initial.count);
  $("count").max = String(MAX_SESSION);

  function refresh(rerenderLists) {
    if (rerenderLists) {
      renderTopics(filters, topics, index);
    }
    const available = filterSpots(index, { ...filters, includeDrafts: filters.preview }).length;
    $("available").textContent = available > 0 ? format(UI.available, { n: available }) : UI.noSpots;
    $("start").disabled = available === 0;
    $("count").max = String(Math.max(1, Math.min(available, MAX_SESSION)));
    window.history.replaceState(null, "", `?${filtersToSearch(filters)}`);
  }

  renderRoles(filters);
  renderDifficulties(filters);
  refresh(true);

  $("select-form").addEventListener("change", (e) => {
    const roleChanged = e.target.name === "role";
    filters = readFilters(initial.preview);
    if (roleChanged) {
      filters = { ...filters, topics: [] };
    }
    refresh(roleChanged || e.target.name === "difficulty");
  });

  $("select-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const entries = filterSpots(index, { ...filters, includeDrafts: filters.preview });
    const ids = pickSession(entries, filters.count);
    location.href = `trainer?s=${ids.join(",")}&i=0`;
  });

  const answerLog = createHistory();
  const { answered, best } = answerLog.stats();
  $("history-summary").textContent = format(UI.historySummary, { answered, best });
}

try {
  await start();
} catch (err) {
  if (!(err instanceof DataError)) { console.error(err); }
  const box = $("load-error");
  box.textContent = err instanceof DataError ? err.message : UI.generic;
  box.hidden = false;
}
