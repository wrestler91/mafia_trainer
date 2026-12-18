import path from "node:path";

// Чистый резолвер пути запроса для dev-сервера. exists(file) подставляется снаружи.
export function resolveRequestPath(rootDir, rawPathname, exists) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return { status: 400 };
  }
  if (decoded.includes("\0")) {
    return { status: 400 };
  }
  let candidate = path.resolve(rootDir, "." + decoded);
  const rel = path.relative(rootDir, candidate);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return { status: 403 };
  }
  if (decoded.endsWith("/") || (!path.extname(candidate) && exists(path.join(candidate, "index.html")))) {
    candidate = path.join(candidate, "index.html");
  } else if (!path.extname(candidate) && !exists(candidate)) {
    candidate += ".html";
  }
  return exists(candidate) ? { status: 200, file: candidate } : { status: 404 };
}
