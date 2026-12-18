// Общие константы формата спота. Чистый модуль без DOM: его импортируют и scripts/lib/*, и web/js/*.
export const SPOT_FORMAT_VERSION = 1;
export const ROLES = Object.freeze(["peaceful", "sheriff", "mafia", "don"]);
// Порядок = ранг оценки (совпадает с CSS grade--* в web/css/components.css)
export const GRADES = Object.freeze(["best", "ok", "slip", "err", "blunder"]);
export const STATUSES = Object.freeze(["draft", "review", "published", "disputed"]);
export const PUBLISHED = "published";
export const DISPUTED = "disputed";
// Статусы, попадающие в production-сборку: disputed остаётся доступным по ссылке
export const PUBLIC_STATUSES = Object.freeze([PUBLISHED, DISPUTED]);
export const STAGES = Object.freeze(["speeches", "nomination", "vote", "night", "bestMove"]);
export const TARGET_ACTIONS = Object.freeze(["vote", "nominate", "shoot", "check"]);
export const LAYERS = Object.freeze(["calculated", "expert"]);
export const SEAT_COUNT = 10;
export const MAX_FOULS = 4;
