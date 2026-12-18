import { DEFAULT_SESSION, MAX_SESSION } from "../config.js";
import { PUBLISHED, ROLES } from "../spot/format.js";

const SLUG = /^[a-z0-9-]+$/;
const DIFFICULTIES = [1, 2, 3];
const DEFAULT_ROLE = "peaceful";

// disputed не попадает в новые сессии (но остаётся доступным по ссылке)
export function filterSpots(index, { role, topics = [], difficulties = [], includeDrafts = false }) {
  return index.spots.filter(
    (s) =>
      s.role === role &&
      (topics.length === 0 || topics.includes(s.topic)) &&
      (difficulties.length === 0 || difficulties.includes(s.difficulty)) &&
      (includeDrafts || s.status === PUBLISHED),
  );
}

export function pickSession(entries, count, random = Math.random) {
  const copy = [...entries];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const size = Math.min(Math.max(count, 1), copy.length);
  return copy.slice(0, size).map((s) => s.id);
}

const splitList = (value) => (value ? value.split(",") : []);

export function parseFilters(search) {
  const params = new URLSearchParams(search);
  const role = ROLES.includes(params.get("role")) ? params.get("role") : DEFAULT_ROLE;
  const topics = [...new Set(splitList(params.get("topics")).filter((t) => SLUG.test(t)))];
  const difficulties = [...new Set(splitList(params.get("d")).map(Number).filter((d) => DIFFICULTIES.includes(d)))].sort();
  const rawCount = Number.parseInt(params.get("count") ?? "", 10);
  const count = Number.isNaN(rawCount) ? DEFAULT_SESSION : Math.min(Math.max(rawCount, 1), MAX_SESSION);
  return { role, topics, difficulties, count, preview: params.get("preview") === "1" };
}

export function filtersToSearch({ role, topics, difficulties, count, preview }) {
  const params = new URLSearchParams({ role });
  if (topics.length > 0) { params.set("topics", topics.join(",")); }
  if (difficulties.length > 0) { params.set("d", difficulties.join(",")); }
  params.set("count", String(count));
  if (preview) { params.set("preview", "1"); }
  return params.toString();
}
