// Все тексты интерфейса (только русский). Плейсхолдеры {name} заполняет format().
export { fillTemplate as format } from "./spot/template.js";

export const ROLE_LABEL = Object.freeze({ peaceful: "Мирный", sheriff: "Шериф", mafia: "Мафия", don: "Дон" });

export const ROLE_BOX = Object.freeze({
  peaceful: "Вы мирный: видите только публичный лог. Скрытых знаний нет.",
  mafia: "Вы мафия: знаете состав мафии и дона. Остальное — публичный лог.",
  don: "Вы дон: знаете мафию. Ваши проверки на шерифа отмечены сплошной рамкой.",
  sheriff: "Вы шериф: видите итоги своих проверок. Остальное — публичный лог.",
});

export const GRADE_LABEL = Object.freeze({
  best: "Лучший",
  ok: "Приемлемый",
  slip: "Неточность",
  err: "Ошибка",
  blunder: "Грубая ошибка",
});

export const LAYER_LABEL = Object.freeze({
  calculated: "Ответ: рассчитано",
  expert: "Ответ: экспертное мнение",
});

export const STAGE_LABEL = Object.freeze({
  speeches: "Речи",
  nomination: "Выставление",
  vote: "Голосование",
  night: "Ночь",
  bestMove: "Лучший ход",
});

export const PERIOD_LABEL = Object.freeze({ day: "День", night: "Ночь" });

export const ACTION_HEAD = Object.freeze({
  vote: "Голосовать в {seat}",
  nominate: "Выставить {seat}",
  shoot: "Стрелять в {seat}",
  check: "Проверить {seat}",
  bestMove: "ЛХ: {list}",
});

export const LOG = Object.freeze({
  zeroNightLabel: "договорка",
  zeroNightText: "Мафия договаривается. Шериф и дон знакомятся с ведущим.",
  nominated: "выставл.",
  voted: "голос.",
  result: "итог",
  shot: "отстрел",
  miss: "Промах",
  split: "попил",
  lift: "подъём",
  liftVotes: "За подъём обоих: {voters}",
  liftVotesTied: "За подъём всех поделивших: {voters}",
  splitByFirst: "Попились {a} и {b} по просьбе 1-го игрока",
  splitByTenth: "Попились {a} и {b} по решению 10-го игрока",
  killed: "Убит {seat}",
  left: "Ушёл {seat}",
  removed: "Удалён {seat}",
  bestMove: "ЛХ {seat}",
  speech: "речь {seat}",
  nominationItem: "{target} (выставил {by})",
  ballot: "за {target}: {voters}",
  noVoters: "—",
});

export const SEAT_NOTE = Object.freeze({
  killed: "убит · Н{n}",
  voted: "ушёл · Д{n}",
  removed: "удалён · Д{n}",
});

export const CENTER = Object.freeze({
  vote: "На голосовании: {list}",
  nominated: "Выставлены: {list}",
  noNominations: "Выставлений нет",
  alive: "В игре {alive} из {total}",
});

export const NOW = Object.freeze({
  base: "Сейчас: {stage}.",
  withCandidates: "Сейчас: {stage}. Кандидаты: {list}.",
});

export const UI = Object.freeze({
  progress: "Спот {i} из {n}",
  protocolTitle: "Протокол",
  protocolSpot: "Протокол (спот {n})",
  difficulty: "Сложность",
  critical: "Критический круг",
  you: "Вы: ",
  next: "Следующий спот",
  finish: "Завершить",
  again: "Ещё раз",
  dispute: "Отметить спорным",
  topicLink: "В библиотеку темы",
  trueRoles: "Как было на самом деле",
  evalsTitle: "Оценки вариантов",
  draftDisclaimer: "Черновик · разбор не проверен экспертом.",
  disputedBanner: "Разбор оспаривается и будет перепроверен.",
  nominationOrder: "Выставлены по порядку: {list}",
  principle: "Принцип",
  calculation: "Расчёт",
  typicalMistake: "Типичная ошибка",
  skip: "Пропустить спот",
  disputedMark: "оспаривается",
  badLink: "Некорректная ссылка",
  notFound: "Спот не найден",
  network: "Не удалось загрузить данные",
  staleSpot: "Спот обновлён — перезагрузите страницу",
  reloadPage: "Вышла новая версия тренажёра — перезагрузите страницу",
  generic: "Что-то пошло не так",
  start: "Начать",
  noSpots: "Нет опубликованных спотов по фильтру",
  available: "Доступно: {n}",
  historySummary: "Отвечено: {answered} · лучших с первой попытки: {best}",
  libraryTitle: "Библиотека",
  noTopicSpots: "Споты появятся позже",
  statusMark: { draft: "черновик", review: "на проверке", published: "", disputed: "оспаривается" },
});
