import { createHash } from "node:crypto";
import { fillTemplate } from "../../web/js/spot/template.js";

export const ANALYSIS_FIELDS = Object.freeze(["evaluation", "explanation", "trueRoles"]);
const HASH_LENGTH = 12;

export function toAnalysis(spot) {
  return {
    id: spot.id,
    version: spot.version,
    evaluation: spot.evaluation,
    explanation: spot.explanation,
    trueRoles: spot.trueRoles ?? null,
  };
}

// JSON с отсортированными ключами: хеш не зависит от порядка ключей в исходном файле
function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function analysisFileName(analysis) {
  const hash = createHash("sha256").update(canonicalJson(analysis)).digest("hex").slice(0, HASH_LENGTH);
  return `analysis/${analysis.id}.${hash}.json`;
}

export function renderTag(tag, tagsById) {
  const def = tagsById.get(tag.tag);
  if (!def) {
    throw new Error(`Unknown speech tag: ${tag.tag}`);
  }
  const args = tag.args ?? [];
  return fillTemplate(def.text, { seat: args[0], list: args.join(def.args === "pair" ? " и " : ", ") });
}

export function toPublicSpot(spot, { topics, rulesets, tags }, analysisFile) {
  const tagsById = new Map(tags.tags.map((t) => [t.id, t]));
  const topic = topics.topics.find((t) => t.role === spot.hero.role && t.slug === spot.topic);
  const ruleset = rulesets.get(spot.ruleset);
  const { $schema, author, ...rest } = spot;
  const publicFields = Object.fromEntries(Object.entries(rest).filter(([key]) => !ANALYSIS_FIELDS.includes(key)));
  return {
    ...publicFields,
    topic: { slug: topic.slug, title: topic.title },
    ruleset: { id: ruleset.id, title: ruleset.title },
    speechTags: spot.speechTags.map((t) => ({ ...t, text: renderTag(t, tagsById) })),
    analysisFile,
  };
}
