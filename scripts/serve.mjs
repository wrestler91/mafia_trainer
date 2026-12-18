import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHeaders, headersFor } from "./lib/headers.js";
import { DEV_ONLY_PAGES, DIST_DIR } from "./lib/paths.js";
import { resolveRequestPath } from "./lib/static-path.js";

const DEFAULT_PORT = 8000;
const HOST = "127.0.0.1";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

const exists = (file) => {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
};

function loadHeaderRules() {
  const file = path.join(DIST_DIR, "_headers");
  return exists(file) ? parseHeaders(fs.readFileSync(file, "utf8")) : [];
}

function productionHeaders(rules, pathname, file) {
  const headers = Object.fromEntries(headersFor(rules, pathname));
  if (DEV_ONLY_PAGES.includes(path.basename(file))) {
    delete headers["content-security-policy"];
  }
  return headers;
}

function handle(req, res, rules) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const pathname = new URL(req.url, "http://x").pathname;
  const resolved = resolveRequestPath(DIST_DIR, pathname, exists);
  if (resolved.status !== 200) {
    res.writeHead(resolved.status).end();
    return;
  }
  const type = MIME[path.extname(resolved.file)] ?? "application/octet-stream";
  res.writeHead(200, { ...productionHeaders(rules, pathname, resolved.file), "Content-Type": type });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(resolved.file).pipe(res);
}

export function startServer({ port = Number(process.env.PORT) || DEFAULT_PORT } = {}) {
  const rules = loadHeaderRules();
  const server = http.createServer((req, res) => {
    try {
      handle(req, res, rules);
    } catch (err) {
      console.error(err);
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end();
    }
  });
  server.listen(port, HOST, () => console.log(`http://${HOST}:${port}/`));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startServer();
}
