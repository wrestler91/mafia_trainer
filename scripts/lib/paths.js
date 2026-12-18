import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const toPath = (relative) => fileURLToPath(new URL(relative, import.meta.url)).replace(/\/$/, "");

export const ROOT = toPath("../../");
export const CONTENT_DIR = toPath("../../content");
export const SPOTS_DIR = toPath("../../content/spots");
export const SCHEMA_DIR = toPath("../../content/schema");
export const WEB_DIR = toPath("../../web");
export const DIST_DIR = toPath("../../dist");

// Страницы только для разработки: не попадают в production-сборку
export const DEV_ONLY_PAGES = Object.freeze(["styleguide.html"]);

export function resolveOutDir(arg) {
  if (arg === undefined) {
    return DIST_DIR;
  }
  const resolved = path.resolve(arg);
  if (resolved === DIST_DIR) {
    return resolved;
  }
  const rel = path.relative(os.tmpdir(), resolved);
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Refusing --out outside dist/ or the temp dir: ${arg}`);
  }
  return resolved;
}
