import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { SCHEMA_DIR } from "./paths.js";

function readSchema(name, schemaDir) {
  return JSON.parse(fs.readFileSync(path.join(schemaDir, name), "utf8"));
}

export function compileValidators(schemaDir = SCHEMA_DIR) {
  const ajv = new Ajv({ allErrors: true, strict: true, discriminator: true });
  const compile = (name) => ajv.compile(readSchema(name, schemaDir));
  return {
    spot: compile("spot.schema.json"),
    topics: compile("topics.schema.json"),
    tags: compile("tags.schema.json"),
    ruleset: compile("ruleset.schema.json"),
  };
}

export function formatAjvErrors(errors) {
  return (errors ?? []).map((e) => ({ code: "SCHEMA", message: `${e.instancePath || "/"} ${e.message}` }));
}
