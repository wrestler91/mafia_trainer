import fs from "node:fs";
import { toAnalysis, toPublicSpot, analysisFileName } from "../../scripts/lib/split.js";

const read = (rel) => JSON.parse(fs.readFileSync(new URL(`../../content/${rel}`, import.meta.url), "utf8"));

export function loadDemoSpot() {
  return JSON.parse(fs.readFileSync(new URL("../fixtures/demo-spot.json", import.meta.url), "utf8"));
}

export function loadContext() {
  const ruleset = read("rulesets/fiim.json");
  return { topics: read("topics.json"), tags: read("tags.json"), rulesets: new Map([[ruleset.id, ruleset]]) };
}

export function loadDemoPublicSpot() {
  const spot = loadDemoSpot();
  return toPublicSpot(spot, loadContext(), analysisFileName(toAnalysis(spot)));
}

export function loadDemoAnalysis() {
  return toAnalysis(loadDemoSpot());
}
