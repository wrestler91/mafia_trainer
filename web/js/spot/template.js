// Единственный движок плейсхолдеров {name}: общий для сборки и фронтенда.
export function fillTemplate(template, params) {
  return template.replace(/\{(\w+)\}/g, (_, name) => {
    if (!(name in params)) {
      throw new Error(`Missing template param: ${name}`);
    }
    return String(params[name]);
  });
}
