import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { resolveRequestPath } from "../../scripts/lib/static-path.js";
import { DIST_DIR, ROOT, resolveOutDir } from "../../scripts/lib/paths.js";

const root = "/srv/dist";
const files = new Set(["/srv/dist/index.html", "/srv/dist/trainer.html", "/srv/dist/data/index.json"]);
const exists = (f) => files.has(f);
const resolve = (p) => resolveRequestPath(root, p, exists);

test("resolveRequestPath maps routes", () => {
  assert.deepEqual(resolve("/"), { status: 200, file: "/srv/dist/index.html" });
  assert.deepEqual(resolve("/trainer"), { status: 200, file: "/srv/dist/trainer.html" });
  assert.deepEqual(resolve("/data/index.json"), { status: 200, file: "/srv/dist/data/index.json" });
  assert.equal(resolve("/missing").status, 404);
});

test("resolveRequestPath rejects bad input", () => {
  assert.equal(resolve("/..%2fpackage.json").status, 403);
  assert.equal(resolve("/%E0%A4%A").status, 400);
  assert.equal(resolve("/a%00b").status, 400);
  assert.equal(resolveRequestPath("/srv/dist", "/../dist-evil/x", () => true).status, 403);
});

test("resolveOutDir accepts dist and temp subdirectories only", () => {
  assert.equal(resolveOutDir(undefined), DIST_DIR);
  const inside = path.join(os.tmpdir(), "mt-out");
  assert.equal(resolveOutDir(inside), inside);
  for (const bad of [".", "..", ROOT, path.join(ROOT, "content"), os.tmpdir(), ""]) {
    assert.throws(() => resolveOutDir(bad), /Refusing --out/, bad);
  }
});
