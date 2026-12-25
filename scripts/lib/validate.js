import { formatAjvErrors } from "./schema.js";
import { checkFirstDay, checkSpotIntegrity, checkUniqueIds } from "./integrity.js";

const withFile = (file, issues) => issues.map((i) => ({ file, ...i }));

function checkTagTemplates(tags) {
  return tags.tags
    .filter((t) => (t.args === "seat" && !t.text.includes("{seat}")) || ((t.args === "list" || t.args === "pair") && !t.text.includes("{list}")))
    .map((t) => ({ file: "tags.json", code: "TAG_TEMPLATE", message: `Тег ${t.id}: в тексте нет плейсхолдера для аргументов` }));
}

function validateReferences(content, validators) {
  const errors = [];
  const check = (data, validate, file) => {
    if (data && !validate(data)) {
      errors.push(...withFile(file, formatAjvErrors(validate.errors)));
      return false;
    }
    return Boolean(data);
  };
  const topicsOk = check(content.topics, validators.topics, "topics.json");
  const tagsOk = check(content.tags, validators.tags, "tags.json");
  for (const [, { relPath, data }] of content.rulesets) {
    check(data, validators.ruleset, relPath);
  }
  if (tagsOk) {
    errors.push(...checkTagTemplates(content.tags));
  }
  return { errors, topicsOk, tagsOk };
}

export function validateContent(content, validators) {
  const errors = [...content.errors];
  const refs = validateReferences(content, validators);
  errors.push(...refs.errors);
  const ctx = {
    topics: content.topics,
    tags: content.tags,
    rulesets: new Map([...content.rulesets].map(([id, v]) => [id, v.data])),
  };
  for (const spot of content.spots) {
    if (!validators.spot(spot.data)) {
      errors.push(...withFile(spot.relPath, formatAjvErrors(validators.spot.errors)));
    } else if (refs.topicsOk && refs.tagsOk) {
      const issues = [...checkSpotIntegrity(spot.data, { ...ctx, relPath: spot.relPath }), ...checkFirstDay(spot.data)];
      errors.push(...withFile(spot.relPath, issues));
    }
  }
  errors.push(...checkUniqueIds(content.spots.filter((s) => s.data?.id)));
  return errors;
}
