# Мафия-тренажёр — правила проекта

## Стек
- Статический сайт, без backend и БД в MVP. Vanilla JS на нативных ES-модулях; без фреймворка, бандлера и TypeScript.
- Dev-зависимости только `ajv` и `@playwright/test`. Новая технология — только по явному решению.

## Структура
- `content/` — споты (`spots/<роль>/<тема>/<id>.json`), `topics.json`, `tags.json`, `rulesets/`, `schema/`.
- `scripts/` — check, build, serve, dev; `scripts/lib/` — логика (тестируется).
- `web/` — сайт: `index.html` = экран выбора, `trainer.html`, `library.html`; `web/js/{spot,data,ui,trainer,select,library}`, `web/css/`, `web/fonts/` (vendored, происхождение в `SOURCE.md`).
- `dist/`, `dist.tmp/` — генерируются, не редактировать. `tests/`, `.github/workflows/`.
- Ссылки внутри приложения без `.html` (`trainer?spot=…`, `library#…`, `./`).

## Формат спота
- Только семантические факты; подписи выводит `web/js/spot/normalize.js`. Есть `formatVersion`.
- `version` растёт при любом изменении ответа. У каждого варианта авторская `grade` и опциональный `comment`; автоматического расчёта нет.
- Один спот = одна роль героя.
- **Правила истории спота — `docs/spots/spot_ruls.md`. Прочитать до создания или правки спота.** Главное: день 1 — событие `split` с 1-м; ночь 1 — всегда отстрел; на девятерых как можно больше выставлений (число не ограничено); восемь за столом — промах в ночь 2; слома нет.
- **id спота неизменяем.** Не переименовывать и не переносить файл в другую тему; перенос = новый спот, старый выводится из `PUBLIC_STATUSES`.
- Статусы: `draft → review → published → (disputed → review)`. В production-сборке `published` и `disputed`; `disputed` открывается по ссылке с баннером, но не попадает в новые сессии.

## Код
- Данные — только через `web/js/data/repository.js`; разбор (analysis) грузится только после ответа.
- DOM через `createElement`/`textContent` (`web/js/ui/dom.js`); без `innerHTML`, без inline `style`/`<script>` на страницах (CSP).
- Все тексты — в `web/js/strings.js`, только русский.
- CSS — только токены из `web/css/tokens.css`.
- Экземпляр истории называть `answerLog`, не `history`.

## Команды
`npm run check | build | build:drafts | serve | dev | test | test:coverage | test:e2e`
- `dev` пересобирает при каждом сохранении в `content/` или `web/`.
- `build --out` принимает только `dist/` или временную папку.
- CI (`.github/workflows/ci.yml`): check, coverage, e2e. Cloudflare Pages: `npm test && npm run build`, каталог `dist`.
- `web/_headers`: правила с `Cache-Control` не должны пересекаться (Cloudflare склеивает заголовки); это проверяет `tests/build/headers.test.js`.

## Тесты
`node:test` с покрытием ≥ 80% для `scripts/lib`, `web/js/spot`, `web/js/data` + Playwright (smoke и CSP).

## Только оператор
git, деплой, установка зависимостей (`npm install`, `npx playwright install chromium`), загрузка шрифтов (если не разрешено явно), `FEEDBACK_ISSUES_URL` в `web/js/config.js`, проверка ⚠-пунктов `content/rulesets/fiim.json`.

## Вне объёма до нового анализа
Движок расчёта, калькулятор, аккаунты.
