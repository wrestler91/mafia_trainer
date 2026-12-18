import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "../../scripts/lib/paths.js";

const BUILD = path.join(ROOT, "scripts/build.mjs");
let base;
let prod;

const listHtml = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".html")).map((f) => path.join(dir, f));
const build = (...args) => execFileSync("node", [BUILD, ...args], { encoding: "utf8" });

before(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "mt-build-"));
  prod = path.join(base, "prod");
  build(`--out=${prod}`);
});

after(() => fs.rmSync(base, { recursive: true, force: true }));

test("production build excludes dev-only pages and keeps headers and root page", () => {
  assert.equal(fs.existsSync(path.join(prod, "styleguide.html")), false);
  assert.equal(fs.existsSync(path.join(prod, "_headers")), true);
  assert.equal(fs.existsSync(path.join(prod, "index.html")), true);
  assert.equal(fs.existsSync(`${prod}.tmp`), false);
});

test("pages have no external fonts, inline styles or inline scripts", () => {
  for (const file of listHtml(prod)) {
    const html = fs.readFileSync(file, "utf8");
    assert.equal(html.includes("fonts.googleapis.com"), false, file);
    assert.equal(/style="/.test(html), false, `${file}: inline style`);
    assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/.test(html), false, `${file}: inline script`);
  }
});

test("vendored fonts match the SHA-256 listed in SOURCE.md", (t) => {
  const source = fs.readFileSync(path.join(ROOT, "web/fonts/SOURCE.md"), "utf8");
  const rows = [...source.matchAll(/^\|\s*`?([\w.-]+\.woff2)`?\s*\|.*\|\s*([0-9a-f]{64})\s*\|/gm)];
  if (rows.length === 0) {
    t.skip("fonts are not vendored yet (operator action, see web/fonts/SOURCE.md)");
    return;
  }
  for (const [, file, sha] of rows) {
    const actual = createHash("sha256").update(fs.readFileSync(path.join(prod, "fonts", file))).digest("hex");
    assert.equal(actual, sha, file);
  }
});

test("drafts build includes the styleguide", () => {
  const out = path.join(base, "drafts");
  build("--drafts", `--out=${out}`);
  assert.equal(fs.existsSync(path.join(out, "styleguide.html")), true);
});

test("--out=. is refused and the project stays intact", () => {
  const result = spawnSync("node", [BUILD, "--out=."], { encoding: "utf8" });
  assert.notEqual(result.status, 0);
  for (const entry of ["package.json", "content", "web"]) {
    assert.equal(fs.existsSync(path.join(ROOT, entry)), true, entry);
  }
});
