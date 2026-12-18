// История ответов в localStorage. Два вкладки пишут одновременно → побеждает последняя запись (принято для MVP).
import { STORAGE_PREFIX } from "../config.js";

const HISTORY_KEY = STORAGE_PREFIX + "history";
const MAX_ENTRIES = 1000;

const isEntry = (e) => e && typeof e.spotId === "string" && Number.isInteger(e.version) && typeof e.choice === "string" && typeof e.grade === "string";

// Экземпляр всегда называйте answerLog, чтобы не затенять window.history
export function createHistory(storage = globalThis.localStorage) {
  function list() {
    try {
      const parsed = JSON.parse(storage.getItem(HISTORY_KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
    } catch {
      return [];
    }
  }

  function record({ spotId, version, choice, grade }) {
    const entries = [...list(), { spotId, version, choice, grade, at: new Date().toISOString() }].slice(-MAX_ENTRIES);
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(entries));
    } catch (err) {
      console.warn("История ответов не сохранена", err);
    }
  }

  function stats() {
    const first = new Map();
    for (const e of list()) {
      const key = `${e.spotId}@${e.version}`;
      if (!first.has(key)) {
        first.set(key, e.grade);
      }
    }
    return { answered: first.size, best: [...first.values()].filter((g) => g === "best").length };
  }

  return { list, record, stats };
}
