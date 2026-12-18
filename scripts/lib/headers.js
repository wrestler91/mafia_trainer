// Минимальный разбор Cloudflare Pages _headers: применяются ВСЕ подходящие правила, повторные заголовки склеиваются через запятую.
export function parseHeaders(text) {
  const rules = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    if (line.trim() === "" || line.trim().startsWith("#")) {
      return;
    }
    if (!/^\s/.test(line)) {
      rules.push({ pattern: line.trim(), headers: [] });
      return;
    }
    const colon = line.indexOf(":");
    if (rules.length === 0 || colon === -1) {
      throw new Error(`_headers:${i + 1}: неверная строка «${line.trim()}»`);
    }
    rules[rules.length - 1].headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
  });
  return rules;
}

function patternToRegExp(pattern) {
  const escaped = pattern.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${escaped.join(".*")}$`);
}

export function headersFor(rules, pathname) {
  const result = new Map();
  for (const rule of rules) {
    if (!patternToRegExp(rule.pattern).test(pathname)) {
      continue;
    }
    for (const [name, value] of rule.headers) {
      const key = name.toLowerCase();
      result.set(key, result.has(key) ? `${result.get(key)}, ${value}` : value);
    }
  }
  return result;
}
