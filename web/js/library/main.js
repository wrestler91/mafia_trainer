import { DataError, createRepository } from "../data/repository.js";
import { PUBLIC_STATUSES } from "../spot/format.js";
import { LAYER_LABEL, UI } from "../strings.js";
import { el } from "../ui/dom.js";

const $ = (id) => document.getElementById(id);
const DIFFICULTY_LEVELS = 3;

function difficultyMark(level) {
  const wrap = el("span", "difficulty");
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", `Сложность ${level} из ${DIFFICULTY_LEVELS}`);
  wrap.append(...Array.from({ length: DIFFICULTY_LEVELS }, (_, i) => el("i", i < level ? "" : "is-off")));
  return wrap;
}

function spotItem(spot) {
  const li = el("li", "topic__spot");
  const link = el("a", "", spot.id);
  link.href = `trainer?spot=${encodeURIComponent(spot.id)}`;
  li.append(link, difficultyMark(spot.difficulty));
  const mark = UI.statusMark[spot.status];
  if (mark) { li.appendChild(el("span", "chip", mark)); }
  return li;
}

function renderTopic(topic, spots) {
  const article = el("article", "topic" + (spots.length > 0 ? " topic--filled" : ""));
  article.id = `topic-${topic.role}-${topic.slug}`;
  article.appendChild(el("h3", "", topic.title));
  article.appendChild(el("p", "", topic.summary));
  const layers = el("p", "topic__layers");
  topic.layers.forEach((l) => layers.appendChild(el("span", "chip chip--blue", LAYER_LABEL[l])));
  article.appendChild(layers);
  if (spots.length === 0) {
    article.appendChild(el("p", "topic__empty", UI.noTopicSpots));
  } else {
    article.appendChild(el("ul", "topic__spots")).append(...spots.map(spotItem));
  }
  return article;
}

async function start() {
  const preview = new URLSearchParams(location.search).get("preview") === "1";
  const repo = createRepository();
  const [index, topics] = await Promise.all([repo.loadIndex(), repo.loadTopics()]);
  const visible = index.spots.filter((s) => preview || PUBLIC_STATUSES.includes(s.status));
  for (const role of ["peaceful", "sheriff", "mafia", "don"]) {
    const own = topics.filter((t) => t.role === role).sort((a, b) => a.order - b.order);
    $(`library-${role}`).replaceChildren(...own.map((t) => renderTopic(t, visible.filter((s) => s.role === role && s.topic === t.slug))));
  }
  if (location.hash) { document.getElementById(location.hash.slice(1))?.scrollIntoView(); }
}

try {
  await start();
} catch (err) {
  if (!(err instanceof DataError)) { console.error(err); }
  const box = $("load-error");
  box.textContent = err instanceof DataError ? err.message : UI.generic;
  box.hidden = false;
}
