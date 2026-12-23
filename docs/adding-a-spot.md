# Как добавить спот

## Шаги

1. Скопируйте ближайший спот в `content/spots/<роль>/<тема>/<роль>-<тема>-NNN.json`. Поставьте `status: "draft"`, `version: 1`. Редактор подсказывает поля через `$schema`.
2. Заполните поля (справочник ниже).
3. `npm run check` — исправьте ошибки (у каждой есть код вида `[VOTER_MISSING]`).
4. `npm run dev` (держите запущенным: каждое сохранение пересобирает данные, ошибки валидации видны в терминале). Откройте `/trainer?spot=<id>` или `/?preview=1`.
5. `status: "review"` → pull request → CI и ревью.
6. `status: "published"` → merge → Cloudflare собирает `npm test && npm run build` → спот на сайте.
7. Меняете ответ опубликованного спота → `version + 1`.
   - Пришёл issue «Отметить спорным» → `status: "disputed"` (спот доступен по ссылке с баннером, в новые сессии не попадает) → правка → `version + 1` → `review` → `published`.
   - **`id` не меняется никогда.** Перенос в другую тему = новый спот с новым id; старый возвращается в `draft`.
8. Новая тема — `content/topics.json`; новый тег речи — `content/tags.json` (только после экспертного ревью, `docs/concept.md` §5.2).

## Правила истории

Попил первого дня, выставления на девятерых, промахи и состав стола — в [`spots/spot_ruls.md`](spots/spot_ruls.md). Прочитайте до того, как писать `publicLog`.

## Справочник полей

| Блок | Содержание |
|------|-----------|
| `phase` | `period` (day/night), `number`, `stage` (speeches, nomination, vote, night, bestMove) |
| `seats` | 10 мест: `n`, `status` (alive/killed/voted/removed), `fouls` (0–4) |
| `hero` | `seat`, `role` (peaceful/sheriff/mafia/don) |
| `hiddenKnowledge` | peaceful — пусто; sheriff — `checks` (red/black); mafia — `partners` (мафия + дон); don — `partners` (2 мафии) + `checks` (sheriff/notSheriff) |
| `publicLog` | события: split (попил первого дня: `seats` — 1-й и его пара, `decidedBy` — 1 или 10, `liftVoters` — голосовавшие за подъём обоих), nomination, vote (ballots со всеми живыми голосами, необязательно liftVoters — голоса за подъём поделивших после повторного равенства), eliminated, killed, miss, bestMove |
| `speechTags` | `day`, `speaker`, `tag` из `content/tags.json`, `args` |
| `question` | `type` (vote/nominate/shoot/check/bestMove/free), `text`, `hint`, `focusSeats` |
| `options` | 2–5 вариантов `A…E`: `action` (`{type, target}`, `{type: "bestMove", targets}` или `{type: "free", label}`) и `text` |
| `evaluation` | на каждый вариант: `grade` (best/ok/slip/err/blunder), `comment`; хотя бы один `best` |
| `explanation` | `principle` (обязательно), `calculation`, `typicalMistake` |
| `trueRoles` | необязательно: реальные роли (2 мафии, дон, шериф) — показываются в разборе |

Оценки: best — лучший; ok — приемлемый; slip — неточность; err — ошибка; blunder — грубая ошибка (`docs/concept.md` §7.1).

Совет: перед массовым наполнением сделайте по одному эталонному споту на каждый тип вопроса.
