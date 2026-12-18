import { PUBLIC_STATUSES, SPOT_FORMAT_VERSION } from "../../web/js/spot/format.js";

const byKey = (a, b) => a.role.localeCompare(b.role) || a.topic.localeCompare(b.topic) || a.id.localeCompare(b.id);

export function selectSpots(spots, includeDrafts) {
  return includeDrafts ? spots : spots.filter((s) => PUBLIC_STATUSES.includes(s.status));
}

export function buildIndex(spots) {
  const entries = spots.map((s) => ({
    id: s.id,
    version: s.version,
    status: s.status,
    role: s.hero.role,
    topic: s.topic,
    difficulty: s.difficulty,
    layer: s.layer,
  }));
  return { formatVersion: SPOT_FORMAT_VERSION, spots: entries.sort(byKey) };
}
