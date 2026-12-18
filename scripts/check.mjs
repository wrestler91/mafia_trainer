import { loadContent } from "./lib/load-content.js";
import { compileValidators } from "./lib/schema.js";
import { validateContent } from "./lib/validate.js";
import { PUBLIC_STATUSES } from "../web/js/spot/format.js";

const content = await loadContent();
const errors = validateContent(content, compileValidators());

if (errors.length > 0) {
  for (const e of errors) {
    console.error(`${e.file}: [${e.code}] ${e.message}`);
  }
  process.exitCode = 1;
} else {
  const publicCount = content.spots.filter((s) => PUBLIC_STATUSES.includes(s.data.status)).length;
  console.log(`OK: ${content.spots.length} spots (${publicCount} public)`);
}
