import { MAX_SESSION } from "../config.js";

const ID_PATTERN = /^[a-z0-9-]+$/;

// Состояние экрана живёт в адресе: ?spot=<id> или ?s=<id>,<id>…&i=<n>
export function parseLocation(search) {
  const params = new URLSearchParams(search);
  const spot = params.get("spot");
  if (spot !== null) {
    return ID_PATTERN.test(spot) ? { mode: "single", spotId: spot } : { mode: "invalid" };
  }
  const raw = params.get("s");
  if (raw === null) {
    return { mode: "invalid" };
  }
  const ids = raw.split(",");
  const index = Number(params.get("i") ?? "0");
  const valid = ids.length >= 1 && ids.length <= MAX_SESSION && ids.every((id) => ID_PATTERN.test(id));
  if (!valid || !Number.isInteger(index) || index < 0 || index >= ids.length) {
    return { mode: "invalid" };
  }
  return { mode: "session", ids, index };
}

export function nextHref(loc) {
  if (loc.mode !== "session" || loc.index >= loc.ids.length - 1) {
    return null;
  }
  return `trainer?s=${loc.ids.join(",")}&i=${loc.index + 1}`;
}

export function progress(loc) {
  return loc.mode === "session" ? { current: loc.index + 1, total: loc.ids.length } : null;
}

export function isLastInSession(loc) {
  return loc.mode === "session" && loc.index === loc.ids.length - 1;
}
