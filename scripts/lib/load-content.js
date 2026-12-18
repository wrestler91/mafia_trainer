import fs from "node:fs/promises";
import path from "node:path";
import { CONTENT_DIR } from "./paths.js";

const SPOT_PATH = /^spots\/[^/]+\/[^/]+\/[^/]+\.json$/;

async function readJson(file, relPath, errors) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (err) {
    errors.push({ file: relPath, code: "JSON_PARSE", message: err.message });
    return null;
  }
}

async function listFiles(dir) {
  try {
    const entries = await fs.readdir(dir, { recursive: true, withFileTypes: true });
    return entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
  } catch (err) {
    if (err.code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

async function loadSpots(contentDir, errors) {
  const spots = [];
  const files = (await listFiles(path.join(contentDir, "spots"))).sort();
  for (const file of files) {
    const relPath = path.relative(contentDir, file).split(path.sep).join("/");
    if (!SPOT_PATH.test(relPath)) {
      errors.push({ file: relPath, code: "UNEXPECTED_FILE", message: "Файл вне схемы spots/<роль>/<тема>/<id>.json" });
      continue;
    }
    const data = await readJson(file, relPath, errors);
    if (data !== null) {
      spots.push({ file, relPath, data });
    }
  }
  return spots;
}

async function loadRulesets(contentDir, errors) {
  const rulesets = new Map();
  const files = (await listFiles(path.join(contentDir, "rulesets"))).sort();
  for (const file of files.filter((f) => f.endsWith(".json"))) {
    const relPath = path.relative(contentDir, file).split(path.sep).join("/");
    const data = await readJson(file, relPath, errors);
    if (data !== null) {
      rulesets.set(data.id ?? path.basename(file, ".json"), { relPath, data });
    }
  }
  return rulesets;
}

export async function loadContent(contentDir = CONTENT_DIR) {
  const errors = [];
  const topics = await readJson(path.join(contentDir, "topics.json"), "topics.json", errors);
  const tags = await readJson(path.join(contentDir, "tags.json"), "tags.json", errors);
  const rulesets = await loadRulesets(contentDir, errors);
  const spots = await loadSpots(contentDir, errors);
  return Object.freeze({ spots, topics, tags, rulesets, errors });
}
