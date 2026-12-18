import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { loadContent } from "./lib/load-content.js";
import { compileValidators } from "./lib/schema.js";
import { validateContent } from "./lib/validate.js";
import { buildIndex, selectSpots } from "./lib/index-builder.js";
import { analysisFileName, toAnalysis, toPublicSpot } from "./lib/split.js";
import { DEV_ONLY_PAGES, WEB_DIR, resolveOutDir } from "./lib/paths.js";

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data) + "\n");
}

async function writeSpot(spot, ctx, dataDir) {
  const analysis = toAnalysis(spot);
  const analysisFile = analysisFileName(analysis);
  await writeJson(path.join(dataDir, analysisFile), analysis);
  await writeJson(path.join(dataDir, "spots", `${spot.id}.json`), toPublicSpot(spot, ctx, analysisFile));
}

async function copyWeb(tmp, drafts) {
  const keep = (src) => drafts || !DEV_ONLY_PAGES.includes(path.basename(src));
  await fs.cp(WEB_DIR, tmp, { recursive: true, filter: keep });
}

export async function main({ drafts = false, out } = {}) {
  const outDir = resolveOutDir(out);
  const content = await loadContent();
  const errors = validateContent(content, compileValidators());
  if (errors.length > 0) {
    for (const e of errors) {
      console.error(`${e.file}: [${e.code}] ${e.message}`);
    }
    return false;
  }
  const tmp = outDir + ".tmp";
  await fs.rm(tmp, { recursive: true, force: true });
  await copyWeb(tmp, drafts);
  const ctx = { topics: content.topics, tags: content.tags, rulesets: new Map([...content.rulesets].map(([id, v]) => [id, v.data])) };
  const spots = selectSpots(content.spots.map((s) => s.data), drafts);
  const dataDir = path.join(tmp, "data");
  await writeJson(path.join(dataDir, "topics.json"), content.topics.topics);
  await Promise.all(spots.map((spot) => writeSpot(spot, ctx, dataDir)));
  await writeJson(path.join(dataDir, "index.json"), buildIndex(spots));
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.rename(tmp, outDir);
  console.log(`Built ${spots.length} spots (mode: ${drafts ? "drafts" : "public"}) → ${outDir}`);
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { drafts: { type: "boolean" }, out: { type: "string" } }, strict: true });
    process.exitCode = (await main({ drafts: values.drafts, out: values.out })) ? 0 : 1;
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
