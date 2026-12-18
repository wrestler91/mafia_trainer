# Implementation Plan: App Architecture & Spot Storage

**Date:** 2026-12-18
**Branch:** not defined (project is not a git repository yet)
**Analysis report:** `.thoughts/2026-12-18_analysis_app-architecture-spots.md`
**Review:** `.thoughts/review-app-architecture-spot-storage.md` (applied in revision 2, see "Review Decisions Applied")
**Request:** Design a minimal-stack MVP architecture for the mafia trainer, define where and how spot data is stored, and define how a new spot is added and published.

---

## General Description

We turn the static prototype of the spot screen into a minimal MVP of the training product. It covers training sessions, a spot screen whose data comes from content files, a minimal topic library, and a defined process for authoring and publishing spots. For the user this means: pick a role, topics, difficulty and count, then solve a stream of spots. After each answer, the user sees the author's grade and comment for every option plus the explanation, and answers are kept on the device. For the author (the project owner, Q-2), a spot is one JSON file in `content/spots/<role>/<topic>/`. VS Code assists through the JSON Schema, `npm run check` validates the file, `npm run dev` rebuilds the local preview on every save, and `npm run build` publishes only spots with a public status (`published`, and `disputed` with a banner).

Layers involved: a content layer (`content/` — spots, topics, ruleset, speech-tag vocabulary, JSON Schemas); a tooling layer (`scripts/` — check, build, local static server with auto-rebuild; `package.json` with two dev dependencies, `ajv` and `@playwright/test`); a frontend layer (`web/` — native ES modules: shared data/normalization modules, the spot screen, the selection screen served as `index.html`, the library screen, self-hosted fonts); and deployment/CI configuration (`web/_headers` for Cloudflare Pages, `.github/workflows/ci.yml`).

The approach follows the report: a static site with no backend (AD-1), vanilla JS on native ES modules with no bundler (AD-2), content-as-code JSON files (AD-3), a semantic spot format. Display labels are derived by a normalizer and never stored (AD-4). One spot has one hero role (AD-5). The build splits each spot into a public question file and a separately loaded analysis file (AD-7, Q-9). The app is a set of separate pages with state in the URL (AD-8). Data is reached only through a repository module, and answer history goes through a `localStorage` module (AD-9, Q-4). Fonts are self-hosted and CSP is set via `_headers` (AD-10, Q-6). The demo spot becomes the first content file (AD-11), and all UI strings live in one module (AD-12, Q-7). Per Q-10, nothing is computed automatically: each option carries an author-assigned grade and an optional comment. There is no engine, no calculation snapshot and no calculator.

Stage order follows dependencies. The content model and its validator come first, because every other piece consumes that format. Then the build that turns content into served data. Then pure frontend modules, the spot screen migration, and the new screens. Fonts and security headers come next, then project rules. The legacy `window.SPOT` prototype keeps working until Stage 4 replaces it, so every stage leaves a runnable system. Agents never run git, hosting setup or dependency installation (R-17, report §9). These are operator actions.

State of the codebase at revision 2 (verified): `package.json` and `package-lock.json` already exist (npm-init defaults, no dependencies, a failing `test` stub); npm 9.2.0 is installed at `/usr/bin/npm`; Node is v22.22.1, and `node --watch-path` works on this Linux host; there is no `node_modules/` and no git repository.

---

## Decisions Applied

| ID | Decision (from the analysis report) | Implemented in |
|----|-------------------------------------|----------------|
| AD-1 | Static site, no backend, no DB in MVP | Stages 2, 4, 5 |
| AD-2 | Vanilla JS on native ES modules, no bundler/framework/TS; local HTTP server needed | Stages 2, 3, 4, 5 |
| AD-3 | Spots are JSON files in `content/spots/<role>/<topic>/<id>.json`; `topics.json`, `rulesets/fiim.json`, `schema/` | Stage 1 |
| AD-4 | Canonical semantic spot format; display labels derived by a normalizer | Stages 1, 3 |
| AD-5 | One spot = one hero role; no `?role=` demo switch | Stages 1, 3, 4 |
| AD-6 | Engine + snapshots — DEFERRED by Q-10, not implemented | — (out of scope) |
| AD-7 | One Node build script: schema + integrity validation, `index.json`, split spot/analysis (`analysis/<id>.<hash>.json`), only `published` in `dist/`; `ajv` as dev dependency | Stages 1, 2 |
| AD-8 | Multi-page site; state in query params (`?spot=`, session params, select filters) | Stages 4, 5 |
| AD-9 | Repository module `loadIndex/loadSpot/loadAnalysis/loadTopics`; history module over `localStorage` | Stages 3, 4 |
| AD-10 | Self-hosted Inter + IBM Plex Mono; CSP via `_headers` | Stage 6 |
| AD-11 | Demo spot migrated to `content/spots/…`, becomes test fixture; `spot-data.js` deleted | Stages 1, 4 |
| AD-12 | UI strings in one module; option heads typed by action, not hardcoded "Голосовать в" | Stages 3, 4 |
| Q-1 | No accounts, everything free | Stages 2, 5 (no auth anywhere) |
| Q-2 | The author is the user; JSON in VS Code + schema + `npm run check` | Stages 1, 7 |
| Q-3 / Q-9 | Analysis is a separate static file loaded only after answering; no server | Stages 2, 3, 4 |
| Q-4 | Answer history in `localStorage` (spot id + version, choice, grade, date) | Stages 3, 4, 5 |
| Q-5 | `node:test` with ≥ 80% on validator/normalizer modules + one Playwright smoke test of the spot screen | Stages 1–5 |
| Q-6 | GitHub + Cloudflare Pages (`_headers`, PR previews) | Stage 6 (operator: project setup) |
| Q-7 | Russian only; plain string fields, one UI dictionary module | Stages 1, 3 |
| Q-8 | "Отметить спорным" = link to a new GitHub issue with spot id and version; URL configured once the repo exists | Stage 4 (operator: set URL) |
| Q-10 | No automatic calculation: per-option author grade + optional comment; no Δ/percentages; `layer` is an author label; engine, snapshots, calculator out of scope | Stages 1, 2, 3, 4 |

---

## Review Decisions Applied

Each review finding was checked against the code and the rest of the plan. "Adapted" means the fix differs from the review's suggestion, with the reason.

| Review item | Decision | Stage(s) |
|-------------|----------|----------|
| 2.1 `--out` + recursive `fs.rm` can delete any directory | Applied. `resolveOutDir()` accepts only `DIST_DIR` or a path strictly inside `os.tmpdir()`; anything else (incl. `.`, `..`, a project ancestor, an empty value) or an unknown flag exits 1 before any write. Build writes to `<out>.tmp` and swaps atomically (§5 note) | 2, 6 |
| 2.2 Overlapping `_headers` rules merge `Cache-Control` | Applied: non-overlapping patterns (`/data/index.json`, `/data/topics.json`, `/data/spots/*` vs `/data/analysis/*`); a parser test asserts no path gets two `Cache-Control` values | 6 |
| 2.3 No root page in production | Adapted: instead of `_redirects`, the selection page itself becomes `web/index.html` (the root of both Cloudflare Pages and `serve.mjs`). No redirect hop, no extra file, dev and prod behave the same | 2, 5 |
| 2.4 `disputed` vanishes from the build | Applied (Option A): `PUBLIC_STATUSES = ["published", "disputed"]` in `format.js`; `disputed` spots are built, playable by direct link and in running sessions, shown with a banner, excluded from new sessions | 1, 2, 4, 5 |
| 2.5 Tests never run automatically | Applied: Cloudflare build command `npm test && npm run build` (operator) + `.github/workflows/ci.yml` (check, coverage, e2e on PR). Writing the workflow file is an agent task; enabling it needs the repo (operator) | 6 |
| 3.1 Stale premises (`package.json` exists, npm installed) | Applied: `package.json` is `[MODIFY]`; npm install-step and Risk 2 rewritten; `package-lock.json` is kept and updated by `npm install` | 1, Files, Risks |
| 3.2 Deploy while a tab is open → analysis 404 | Applied: `loadAnalysis` 404 → `DataError(UI.staleSpot)` («Спот обновлён — перезагрузите страницу») | 3 |
| 3.3 Session blocked by a missing spot | Applied: `#skip` link next to `#load-error` in session mode | 4 |
| 3.4 Re-answers inflate stats | Applied: every attempt is recorded; `stats()` counts unique `(spotId, version)` and grades only the first attempt | 3 |
| 3.5 Two tabs, read-modify-write | Applied as documentation + test: last write wins, accepted for MVP | 3 |
| 3.6 `serve.mjs` path handling | Applied: pure `resolveRequestPath()` in `scripts/lib/static-path.js` (URIError → 400, NUL → 400, `path.relative` check, directory → `index.html`, extensionless → `.html`), unit-tested | 2 |
| 3.7 Protocol integrity gaps | Applied with FIIM adjustments: several `vote` events per day are legal (popil re-vote, raise-all), so «one ballot per alive voter» is checked **per vote event**; at most one `bestMove`, by the seat killed that night | 1 |
| 3.8 Noisy `oneOf` errors | Applied: Ajv `discriminator: true` + `discriminator: { propertyName: "type" }` on `publicLog` items and `action` | 1 |
| 3.9 Ajv `strictTypes` on `oneOf` branches | Applied: every branch declares `type: "object"` | 1 |
| 3.10 Cloudflare «pretty URLs» redirect `.html` | Applied: in-app links are extensionless (`trainer?spot=…`, `library#…`, `./`); `serve.mjs` maps extensionless paths to `.html` the same way | 2, 4, 5 |
| 3.11 `?preview` in production | Not applied: the production index holds no draft/review spots, so `preview` changes no count, and the draft disclaimer depends on the spot status, not on the flag. No observable effect, no code needed | — |
| 4.3 `dev` without rebuild | Applied (Option A): `node --watch-path=content --watch-path=web scripts/dev.mjs` (verified to work on this host) | 2 |
| 4.4 CSP only in production | Applied: `serve.mjs` sends headers parsed from `dist/_headers` (CSP skipped only for dev-only pages such as `styleguide.html`); Playwright fails on CSP console errors | 6 |
| 4.5 Enum duplication `format.js` ↔ schema | Applied: guard test `tests/content/schema-enums.test.js` | 1 |
| 4.6 Tests coupled to message text | Applied: errors carry a stable `code`; tests assert codes | 1 |
| 4.7 Spot id stability | Applied (Option A): rule «id never changes; moving a spot to another topic = new spot, old one unpublished» in `CLAUDE.md` and `docs/adding-a-spot.md` | 7 |
| 4.8 Font provenance | Applied (Option A): vendored `woff2` + `web/fonts/SOURCE.md` (package, version, URL, SHA-256); download is an operator action or a one-time agent action with explicit permission | 6 |
| §5 `history` name shadows `window.history` | Applied: the history store instance is always named `answerLog` | 4, 5 |
| §5 `MAX_SESSION` 50 vs 100 | Applied: one constant `MAX_SESSION = 50` in `web/js/config.js`, used by `session.js` and `pick.js` | 3, 4, 5 |
| §5 Atomic build output | Applied: build into `<out>.tmp`, then `rm <out>` + `rename` | 2 |
| §5 Hash vs key order | Applied: test that reordering keys in the source file keeps the hash | 2 |
| §5 Stray files under `content/spots/` | Applied: unexpected paths are reported with code `UNEXPECTED_FILE` | 1 |
| §5 E2E error scenario | Applied: analysis request → 500 re-enables submit and shows `#load-error` | 4 |
| §5 Newer `formatVersion` | Applied: `DataError(UI.reloadPage)` instead of the generic error | 3 |
| §5 Duplicate template engines | Applied: one `fillTemplate()` in `web/js/spot/template.js`, used by `split.js` and `strings.js` | 2, 3 |
| §5 Stage 3 amends Stage 2 `split.js` | Applied: tag text embedding moved into Stage 2; Risk 10 removed | 2, 3 |
| §5 `#evals` heading | Applied: `<h3 id="evals-title">` + `aria-labelledby` | 4 |
| §5 Responsive check of new screens | Applied: manual check at 320/768/1440 in Stage 5 verification | 5 |
| §5 History-weighted picking, next-spot prefetch, `#available` debounce | Not applied (YAGNI for MVP; `change` fires once per click, so debounce brings nothing). `pickSession` keeps the `random` injection, so weighting can be added later without breaking callers | — |

---

## Files Overview

- **New files:**
  - `.gitignore` — `node_modules/`, `dist/`, `dist.tmp/`, `test-results/`, `playwright-report/` (Stage 1, extended in Stages 2, 4)
  - `content/schema/spot.schema.json`, `topics.schema.json`, `tags.schema.json`, `ruleset.schema.json` — JSON Schemas (Stage 1)
  - `content/topics.json` — topic catalogue from `concept.md` §6 (Stage 1)
  - `content/tags.json` — speech-tag vocabulary from `concept.md` §5.1 (Stage 1)
  - `content/rulesets/fiim.json` — FIIM rule parameters from `concept.md` §2 (Stage 1)
  - `content/spots/peaceful/popil-3/peaceful-popil-3-001.json` — migrated demo spot (Stage 1)
  - `web/js/spot/format.js` — shared format constants (Stage 1)
  - `scripts/lib/paths.js`, `scripts/lib/load-content.js`, `scripts/lib/schema.js`, `scripts/lib/integrity.js`, `scripts/lib/validate.js`, `scripts/check.mjs` — content validation (Stage 1)
  - `web/js/spot/template.js`, `scripts/lib/split.js`, `scripts/lib/index-builder.js`, `scripts/lib/static-path.js`, `scripts/build.mjs`, `scripts/serve.mjs`, `scripts/dev.mjs` — build, local server, auto-rebuild (Stage 2)
  - `web/js/strings.js`, `web/js/config.js`, `web/js/spot/normalize.js`, `web/js/spot/protocol.js`, `web/js/spot/analysis.js`, `web/js/data/repository.js`, `web/js/data/history.js`, `web/js/ui/dom.js` — shared frontend modules (Stage 3)
  - `web/js/trainer/main.js`, `web/js/trainer/render.js`, `web/js/trainer/interact.js`, `web/js/trainer/session.js` — spot screen (Stage 4)
  - `playwright.config.js`, `tests/e2e/trainer.smoke.spec.js` — smoke test (Stage 4)
  - `web/index.html` (selection page), `web/js/select/main.js`, `web/js/select/pick.js`, `web/library.html`, `web/js/library/main.js`, `web/css/pages.css` — new screens (Stage 5)
  - `web/fonts/*.woff2`, `web/fonts/OFL-Inter.txt`, `web/fonts/OFL-IBMPlexMono.txt`, `web/fonts/SOURCE.md`, `web/css/fonts.css`, `web/_headers`, `scripts/lib/headers.js`, `.github/workflows/ci.yml` — fonts, security headers, CI (Stage 6)
  - `CLAUDE.md`, `docs/adding-a-spot.md` — project rules and authoring guide (Stage 7)
  - Tests: `tests/content/validate.test.js`, `tests/content/schema-enums.test.js` (Stage 1); `tests/build/split.test.js`, `tests/build/index-builder.test.js`, `tests/build/static-path.test.js` (Stage 2); `tests/web/normalize.test.js`, `tests/web/protocol.test.js`, `tests/web/analysis.test.js`, `tests/web/repository.test.js`, `tests/web/history.test.js`, `tests/helpers/fixtures.js` (Stage 3); `tests/web/session.test.js` (Stage 4); `tests/web/pick.test.js` (Stage 5); `tests/build/headers.test.js`, `tests/build/build-output.test.js` (Stage 6)
- **Modified files:**
  - `package.json` — already exists (npm-init defaults); rewritten with scripts and dev dependencies `ajv`, `@playwright/test` (Stage 1; scripts extended in Stages 2, 4). `package-lock.json` already exists and is updated by the operator's `npm install`; it is kept under version control.
  - `scripts/serve.mjs` — sends headers from `dist/_headers` (Stage 6)
  - `web/trainer.html` — module entry, data-driven header/question/analysis, new analysis actions (Stage 4); navigation links (Stage 5); self-hosted fonts (Stage 6)
  - `web/css/trainer.css` — evaluation list replaces probability bars; load-error state (Stage 4)
  - `web/css/components.css` — `seat__role--sheriff` badge (Stage 4)
  - `web/styleguide.html` — self-hosted fonts (Stage 6)
  - `web/css/tokens.css` — no change in value; font families now resolve to self-hosted faces (Stage 6, verification only)
- **Deleted files:**
  - `web/js/spot-data.js`, `web/js/render.js`, `web/js/trainer.js` (Stage 4)
- **Operator actions:**
  - `npm install` (npm 9.2.0 is already installed; before Stage 1 verification, again after Stage 4 for `@playwright/test`).
  - `npx playwright install chromium` (before Stage 4 verification).
  - `git init`, create the GitHub repository (public, so that users can open issues — Q-8), first commit including `package-lock.json` (after any stage; required before deploy). The CI workflow from Stage 6 starts running on PRs once the repo exists.
  - Create the Cloudflare Pages project: build command `npm test && npm run build`, output directory `dist`, Node 22 (after Stage 6).
  - Download the font files listed in `web/fonts/SOURCE.md` (or allow the implementor to do it once) and confirm the SHA-256 values (Stage 6).
  - Set `FEEDBACK_ISSUES_URL` in `web/js/config.js` to `https://github.com/<owner>/<repo>/issues/new` once the repo exists (after Stage 4).
  - Verify the ⚠ items of `content/rulesets/fiim.json` against the current FIIM regulation and set `"verified": true` (content task, before publishing spots).

---

## Stage 1: Content Model, Schemas and `npm run check`

**Covers:** M-1, M-2 (validation part), M-9 (validator tests)
**Description:**
Introduces the canonical semantic spot format as files plus the tool that validates them. Covered: JSON Schemas, topic catalogue, tag vocabulary, FIIM ruleset, the demo spot migrated into the new format, and `npm run check` (schema + referential integrity). The web prototype is untouched and keeps running from `web/js/spot-data.js`, so the system stays working. The stage can be tested on its own: `npm run check` passes on real content, and unit tests feed it broken copies of the demo spot.

**What, Where, and How:**

- **File:** `package.json` [MODIFY]
  - **Action:** Rewrite the existing npm-init manifest into the project manifest.
  - **Where:** project root. The current file has `"name": "mafia_trainer"`, `"version": "1.0.0"`, `"main": "index.js"`, `"directories": { "doc": "docs" }`, a failing `test` stub, empty `keywords`/`author`/`description`, `"license": "ISC"`.
  - **Details:** Remove `main`, `directories`, `keywords`, `author`, `description` and the `test` stub (the project is not a library). Keep `"version": "1.0.0"`. Replace `"license": "ISC"` with `"license": "UNLICENSED"` together with `"private": true` (the content is not open-licensed; the operator may change it). Do not hand-edit `package-lock.json`: the operator's `npm install` updates it. Set `"name": "mafia-trainer"`, `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }`. Scripts: `"check": "node scripts/check.mjs"`, `"test": "node --test \"tests/**/*.test.js\""`, `"test:coverage": "node --test --experimental-test-coverage --test-coverage-include=\"scripts/lib/**\" --test-coverage-include=\"web/js/spot/**\" --test-coverage-include=\"web/js/data/**\" --test-coverage-lines=80 --test-coverage-branches=80 --test-coverage-functions=80 \"tests/**/*.test.js\""`. `devDependencies`: `"ajv": "^8"`. No runtime `dependencies`.
  - **References:** AD-7 "Open detail" (ajv as the single validator dev dependency); report §6.3 (`node:test`).

- **File:** `.gitignore` [CREATE]
  - **Action:** Add ignore list.
  - **Where:** project root.
  - **Details:** `node_modules/`.
  - **References:** report §5 note: `dist/` is not stored in git (added in Stage 2).

- **File:** `web/js/spot/format.js` [CREATE]
  - **Action:** Add shared format constants (pure ES module, no DOM), imported by both `scripts/lib/*` and `web/js/spot/*`.
  - **Where:** new file.
  - **Details:** `export const SPOT_FORMAT_VERSION = 1;` `export const ROLES = Object.freeze(["peaceful", "sheriff", "mafia", "don"]);` `export const GRADES = Object.freeze(["best", "ok", "slip", "err", "blunder"]);` (order = rank, matches CSS `grade--*` in `web/css/components.css:229-233`). `export const STATUSES = Object.freeze(["draft", "review", "published", "disputed"]);` (`concept.md` §11.2: `draft → review → published → (disputed → review)`). `export const PUBLISHED = "published";` `export const DISPUTED = "disputed";` `export const PUBLIC_STATUSES = Object.freeze([PUBLISHED, DISPUTED]);` (statuses included in the production build; a disputed spot stays reachable so links, running sessions and history keep working — review 2.4). `export const STAGES = Object.freeze(["speeches", "nomination", "vote", "night", "bestMove"]);` `export const TARGET_ACTIONS = Object.freeze(["vote", "nominate", "shoot", "check"]);` `export const LAYERS = Object.freeze(["calculated", "expert"]);` `export const SEAT_COUNT = 10;` `export const MAX_FOULS = 4;`
  - **References:** constants-at-top-of-module convention, `web/js/trainer.js:7-9` (report §6.2 Configuration).

- **File:** `content/schema/spot.schema.json` [CREATE]
  - **Action:** Add JSON Schema (draft-07, `additionalProperties: false` on every object) for the authored spot.
  - **Where:** new file; `$id`: `"spot.schema.json"`.
  - **Details:** Top-level required fields:
    - `$schema` (string; lets VS Code bind the schema)
    - `formatVersion` (const `1`)
    - `id` (pattern `^(peaceful|sheriff|mafia|don)-[a-z0-9-]+-\d{3}$`)
    - `version` (integer ≥ 1)
    - `status` (enum of `STATUSES`)
    - `topic` (slug pattern `^[a-z0-9-]+$`)
    - `difficulty` (integer 1–3)
    - `layer` (enum `calculated|expert`)
    - `ruleset` (string)
    - `author` (string)
    - `phase`
    - `seats`
    - `hero`
    - `hiddenKnowledge`
    - `publicLog`
    - `speechTags`
    - `question`
    - `options`
    - `evaluation`
    - `explanation`

    Optional fields: `criticalRound` (boolean), `trueRoles`.

    Sub-shapes (`$defs`):
    - Ajv-related conventions (review 3.8, 3.9): every object subschema, including each `oneOf` branch, declares `type: "object"` (required by `strictTypes`); the `publicLog` item and the `action` `oneOf` carry `discriminator: { propertyName: "type" }`, and each branch has `required: ["type"]` with `type` as `const` (or `enum` for the target-action branch). VS Code ignores the unknown `discriminator` keyword, so editor hints are unaffected. All seat arrays (`voters`, `bestMove.seats`, `action.targets`, `focusSeats`) are `uniqueItems: true`.
    - `seatNo`: integer 1–10.
    - `phase`: `{ period: "day"|"night", number: integer ≥ 0, stage: enum STAGES }`.
    - `seats`: array, exactly 10 items of `{ n: seatNo, status: "alive"|"killed"|"voted"|"removed", fouls: integer 0–4 }` (`fouls` optional, default 0).
    - `hero`: `{ seat: seatNo, role: enum ROLES }`.
    - `hiddenKnowledge`: `{ checks?: [{ night: int ≥ 1, seat: seatNo, result: "red"|"black"|"sheriff"|"notSheriff" }], partners?: [{ seat: seatNo, role: "mafia"|"don" }] }`.
    - `publicLog` items: `oneOf` on `type`:
      - `nomination {type, day, by, target}`
      - `vote {type, day, ballots: [{target, voters: seatNo[]}]}`
      - `eliminated {type, day, seat, how: "voted"|"removed"}`
      - `killed {type, night, seat}`
      - `miss {type, night}`
      - `bestMove {type, night, by, seats: seatNo[3]}`
    - `speechTags` items: `{ day: int ≥ 1, speaker: seatNo, tag: string, args?: seatNo[] }`.
    - `question`: `{ type: "vote"|"nominate"|"shoot"|"check"|"bestMove"|"free", text: string, hint?: string, focusSeats?: seatNo[] }`.
    - `options`: 2–5 items of `{ key: "A"…"E", action, text }`, where `action` is `oneOf`:
      - `{ type: enum TARGET_ACTIONS, target: seatNo }`
      - `{ type: "bestMove", targets: seatNo[3] }`
      - `{ type: "free", label: string }`
    - `evaluation`: 2–5 items of `{ key, grade: enum GRADES, comment?: string }`.
    - `explanation`: `{ principle: string (required), calculation?: string, typicalMistake?: string }`.
    - `trueRoles`: array of `{ seat, role: "mafia"|"don"|"sheriff" }`.

    All `string` fields: `minLength: 1`.
  - **References:** AD-4 field list; `concept.md` §4.1, §5.1, §7.1; Q-10 (grade + comment, no Δ); demo data shape `web/js/spot-data.js:2-73`.

- **File:** `content/schema/topics.schema.json`, `content/schema/tags.schema.json`, `content/schema/ruleset.schema.json` [CREATE]
  - **Action:** Add schemas for reference files.
  - **Where:** new files.
  - **Details:**
    - Topics: `{ $schema, topics: [{ role: enum ROLES, slug, title, summary, layers: ("calculated"|"expert")[] minItems 1, order: int }] }`.
    - Tags: `{ $schema, note: string, tags: [{ id: pattern ^[a-z_]+$, group: "role"|"check"|"position"|"version"|"vote"|"behaviour", args: "none"|"seat"|"list", text: string containing "{seat}" or "{list}" when args ≠ none, engineRelevant: boolean }] }`.
    - Ruleset: `{ $schema, id, title, players: 10, composition: { civilian: 6, sheriff: 1, mafia: 2, don: 1 }, foulsMuted: int, foulsRemoved: int, firstDaySingleNomineeVoted: boolean, verified: boolean, notes: string[] }`.
  - **References:** `concept.md` §2, §5.1, §6; R-13.

- **File:** `content/topics.json` [CREATE]
  - **Action:** Add the topic catalogue.
  - **Where:** new file, `"$schema": "schema/topics.schema.json"`.
  - **Details:** One entry per row of `concept.md` §6.1–6.4 (27 topics). `summary` = the "Суть решения" text; `layers` from the "Слой" column (`Теория` → `expert`, `Расчёт` → `calculated`). Slugs:
    - peaceful: `nomination`, `vote`, `two-sheriffs`, `raise-all`, `best-move`, `critical-round`, `popil-2`, `popil-3`, `popil-4`
    - sheriff: `check-choice`, `claim-timing`, `checks-delivery`, `vs-false-sheriff`, `will`, `critical-round`, `popil-2`, `popil-3`, `popil-4`
    - mafia: `shooting`, `false-sheriff`, `partner-vote`, `nomination`, `endgame`
    - don: `sheriff-search`, `counter-sheriff`, `agreement`, `shot-assignment`

    `order` follows the table order. A topic is uniquely identified by `(role, slug)`.
  - **References:** AD-3; `concept.md` §6.

- **File:** `content/tags.json` [CREATE]
  - **Action:** Add the speech-tag vocabulary.
  - **Where:** new file, `"$schema": "schema/tags.schema.json"`.
  - **Details:** Tags of `concept.md` §5.1 that appear in speeches:
    - `claim_sheriff` (none, «Вскрылся шерифом»)
    - `check_red` (seat, «Проверка {seat}: красный»)
    - `check_black` (seat, «Проверка {seat}: чёрный»)
    - `accuses` (seat, «Называет {seat} чёрным»)
    - `defends` (seat, «Защищает {seat}»)
    - `version` (list, «Видит чёрными {list}»)
    - `vote_intent` (seat, «Будет голосовать в {seat}»)
    - `silent` (none, «Молчит»)
    - `vague` (none, «Размыто, без версии»)
    - `aggressive` (none, «Агрессивен»)
    - `changed_position` (none, «Сменил позицию»)

    Behavioural tags have `engineRelevant: false` (`concept.md` §5.2). `note`: "Выставления и лучший ход хранятся как события publicLog (nomination, bestMove), а не как теги речи."
  - **References:** `concept.md` §5.1–5.2; AD-4.

- **File:** `content/rulesets/fiim.json` [CREATE]
  - **Action:** Add FIIM ruleset.
  - **Where:** new file, `"$schema": "../schema/ruleset.schema.json"`.
  - **Details:** `id: "fiim"`, `title: "ФИИМ"`, `players: 10`, composition 6/1/2/1, `foulsMuted: 3`, `foulsRemoved: 4`, `firstDaySingleNomineeVoted: false`, `verified: false`. `notes` lists the ⚠ items of `concept.md` §2 (first-day single nominee; fouls 3/4).
  - **References:** R-13; report §8 risk 5.

- **File:** `content/spots/peaceful/popil-3/peaceful-popil-3-001.json` [CREATE]
  - **Action:** Migrate the demo spot into the semantic format.
  - **Where:** new file; source `web/js/spot-data.js:2-73`.
  - **Details:**
    - Header fields: `"$schema": "../../../schema/spot.schema.json"`, `formatVersion: 1`, `id: "peaceful-popil-3-001"`, `version: 1`, `status: "draft"` (the prototype says «разбор не проверен экспертом», `web/trainer.html:127`), `topic: "popil-3"`, `difficulty: 2`, `layer: "calculated"` (prototype chip `web/trainer.html:35`), `ruleset: "fiim"`, `author: "demo"`, `criticalRound: true` (`web/trainer.html:36`).
    - `phase: {period: "day", number: 3, stage: "vote"}`. `hero: {seat: 4, role: "peaceful"}`. `hiddenKnowledge: {}`.
    - `seats`: statuses — 2 and 7 `killed`, 8 and 10 `voted`, the rest `alive`; fouls 1→1, 3→2, 9→1.
    - `publicLog`:
      - Day 1: nominations 3 by 5, 8 by 1; vote with ballots 3:[2,4,6] and 8:[1,3,5,7,8,9,10]; eliminated 8 voted.
      - Night 1: killed 2; bestMove by 2, seats [3,6,9].
      - Day 2: nominations 9 by 6, 10 by 3; vote with ballots 9:[4,6,7] and 10:[1,3,5,9,10]; eliminated 10 voted.
      - Night 2: killed 7.
      - Day 3: nominations 9 by 6, 6 by 9, 3 by 5.
    - `speechTags`:
      - Day 2: 6 `claim_sheriff`, 6 `check_black` [9], 9 `claim_sheriff`, 9 `check_black` [6], 3 `defends` [9].
      - Day 3: 1 `vague`, 3 `accuses` [6], 5 `version` [3,9], 6 `check_red` [5], 9 `check_red` [1].
    - `question: {type: "vote", text: "В кого голосуете?", hint: "Выберите вариант. Голос в ФИИМ обязателен: без выбора он уйдёт последнему выставленному.", focusSeats: [3,6,9]}`.
    - `options`: A vote 9, B vote 6, C vote 3, with the `text` of `spot-data.js:37,39,41`.
    - `evaluation`: A `blunder`, B `best`, C `slip`, no comments. The prototype Δ/percentages are dropped per Q-10.
    - `explanation`: `principle` / `calculation` / `typicalMistake` from `spot-data.js:45-47`.
    - No `trueRoles`.
  - **References:** AD-11, AD-5 (the `roles`/`reveal` entries for the other three roles, `spot-data.js:4-16`, are not migrated).

- **File:** `scripts/lib/paths.js` [CREATE]
  - **Action:** Add path constants.
  - **Where:** new file.
  - **Details:** `ROOT` from `new URL("../../", import.meta.url)`; `CONTENT_DIR`, `SPOTS_DIR`, `SCHEMA_DIR`, `WEB_DIR`, `DIST_DIR` (used from Stage 2) as `fileURLToPath` strings.
  - **References:** report §6.2 Configuration.

- **File:** `scripts/lib/load-content.js` [CREATE]
  - **Action:** Add `export async function loadContent(contentDir = CONTENT_DIR)` (the parameter lets tests point it at a temporary directory).
  - **Where:** new file.
  - **Details:** Reads `topics.json`, `tags.json`, every `rulesets/*.json`, and every file under `spots/` (recursive `fs.readdir` with `{ recursive: true }`). Only paths of the shape `spots/<role>/<topic>/<name>.json` (exactly three levels, `.json`) are loaded; any other regular file (editor backups, `.DS_Store`, a JSON at the wrong depth) is reported as `{ file, code: "UNEXPECTED_FILE", message }` (review §5). Each JSON parse error is collected as `{ file, code: "JSON_PARSE", message }`, never thrown. Returns a frozen `{ spots: [{ file, relPath, data }], topics, tags, rulesets: Map<id, data>, errors }`.
  - **References:** R-7 (never trust file content); report §6.2 error handling (early exit, explicit errors).

- **File:** `scripts/lib/schema.js` [CREATE]
  - **Action:** Add `export function compileValidators()`.
  - **Where:** new file.
  - **Details:** Creates `new Ajv({ allErrors: true, strict: true, discriminator: true })` and compiles the four schemas from `SCHEMA_DIR`. Returns `{ spot, topics, tags, ruleset }`. Also exports `formatAjvErrors(errors)` → `{ code: "SCHEMA", message: "<instancePath> <message>" }[]`. With the discriminator, a malformed log event produces errors only for the branch selected by its `type`, not one error per branch.
  - **References:** AD-7.

- **File:** `scripts/lib/integrity.js` [CREATE]
  - **Action:** Add referential-integrity rules. Each rule is a pure function `(spot, ctx) => Issue[]`, where `Issue = { code, message }`, and stays under 50 lines (R-8). `code` is a stable `UPPER_SNAKE_CASE` identifier; `message` is a Russian author-facing text that may be reworded freely (review 4.6).
  - **Where:** new file.
  - **Details:** `ctx = { relPath, topics, tags, rulesets }`. A shared helper `timeline(spot)` replays `publicLog` once and returns, per day/night, the set of alive seats before that period; rules 5, 6, 13 and 14 use it instead of re-deriving the state. Rules (codes in brackets):
    1. `checkLocation` [`LOCATION`]: `relPath` equals `spots/<hero.role>/<topic>/<id>.json`.
    2. `checkTopic` [`UNKNOWN_TOPIC`]: `(hero.role, topic)` exists in `topics`.
    3. `checkRuleset` [`UNKNOWN_RULESET`]: the id exists in `rulesets`.
    4. `checkSeats` [`SEAT_ORDER`, `HERO_NOT_ALIVE`, `FOULS_NOT_REMOVED`]: `seats[i].n === i + 1`; the hero seat is `alive`; a seat with `fouls === MAX_FOULS` has status `removed`, and an `alive` seat has `fouls < MAX_FOULS`.
    5. `checkEliminations` [`ELIM_MISSING_EVENT`, `ELIM_EXTRA_EVENT`, `ELIM_ALREADY_OUT`]: every non-alive seat has exactly one matching `killed` (status `killed`) or `eliminated` (status `voted`/`removed`) event; alive seats have none; no event eliminates a seat that is already out at that moment. Several `eliminated` events on one day are legal (raise-all).
    6. `checkLogOrder` [`LOG_FUTURE`, `LOG_ORDER`]: events and tags have `day`/`night` ≤ `phase.number`, and appear in non-decreasing chronological order (night N follows day N). Inside one day: speech tags → nominations → vote(s) → eliminations. Several `vote` events on one day are legal (popil re-vote, raise-all vote).
    7. `checkTags` [`UNKNOWN_TAG`, `TAG_ARGS`]: `tag` exists in `tags`; `args` length matches the tag `args` kind (none → absent, seat → 1, list → ≥ 1).
    8. `checkOptions` [`OPTION_KEYS`, `OPTION_ACTION_TYPE`, `OPTION_TARGET_OUT`, `OPTION_NOT_NOMINATED`]: keys are sequential from `A`. Every `action.type` matches `question.type` (`vote` question → only `vote` actions; `free` question → only `free` actions; etc.). For `TARGET_ACTIONS` and `bestMove.targets`, every target is alive. If `question.type === "vote"`, each target is among the current-day nominations.
    9. `checkEvaluation` [`EVAL_KEYS`, `EVAL_NO_BEST`]: the `evaluation` keys equal the `options` keys exactly (same set, no duplicates), and at least one grade is `best`.
    10. `checkHiddenKnowledge` [`HIDDEN_KNOWLEDGE`]:
        - `peaceful`: empty object.
        - `sheriff`: only `checks`, with results `red`/`black`.
        - `mafia`: `partners` = 2 entries (1 `mafia` + 1 `don`), not including the hero seat, and no `checks`.
        - `don`: `partners` = 2 `mafia` entries, and `checks` results are only `sheriff`/`notSheriff`.
        - For every role: a check never targets the hero seat; `checks[].night` ≤ the last night already played (`phase.number`, or `phase.number − 1` when `period === "day"`); a seat is checked at most once.
    11. `checkTrueRoles` (if present) [`TRUE_ROLES`]: exactly 2 `mafia`, 1 `don`, at most 1 `sheriff`, seats unique; consistent with `hero.role` and `hiddenKnowledge`.
    12. `checkFormatVersion` [`FORMAT_VERSION`]: equals `SPOT_FORMAT_VERSION`.
    13. `checkVotes` [`VOTER_OUT`, `VOTER_TWICE`, `VOTER_MISSING`, `BALLOT_NOT_NOMINATED`] (review 3.7): per `vote` event — every voter is alive at that day; no seat appears in two ballots of the same event; every alive seat appears in exactly one ballot of the event (FIIM: an uncast vote goes to the last nominee, so the protocol always lists all alive voters); every ballot target was nominated that day.
    14. `checkActors` [`ACTOR_OUT`, `BEST_MOVE_BY`, `BEST_MOVE_TWICE`]: `nomination.by`, `nomination.target` and `speechTags.speaker` are alive on that day; `bestMove.by` is the seat killed in the same night; at most one `bestMove` event per spot.

    Rules 13–14 cover facts the prototype already shows (demo day 1: 3 + 7 voters = 10 alive; day 2: 3 + 5 = 8 alive). Run the demo spot through them while writing them: it must pass unchanged. If the demo protocol fails a rule, the rule is wrong, not the spot.

    Exports `checkSpotIntegrity(spot, ctx)` — runs all rules and concatenates the results. Also exports `checkUniqueIds(spots)` [`DUPLICATE_ID`] — duplicate `id` across files.
  - **References:** AD-7 integrity list; AD-5; `concept.md` §2, §4.2; constants from `web/js/spot/format.js`; review 3.7, 4.6.

- **File:** `scripts/lib/validate.js` [CREATE]
  - **Action:** Add `export function validateContent(content, validators)`.
  - **Where:** new file.
  - **Details:** Returns `{ file, code, message }[]`:
    1. Load errors.
    2. Reference-file schema errors (topics/tags/each ruleset).
    3. Per-spot schema errors. Integrity runs only if the schema passed.
    4. `checkUniqueIds`.

    Pure: no I/O and no `process.exit`.
  - **References:** R-7.

- **File:** `scripts/check.mjs` [CREATE]
  - **Action:** Add CLI entry.
  - **Where:** new file.
  - **Details:** `loadContent()` → `compileValidators()` → `validateContent()`. Prints each error as `relPath: [CODE] message` to stderr and sets `process.exitCode = 1` when there are errors. Otherwise prints `OK: N spots (P public)`, where public = status in `PUBLIC_STATUSES`.
  - **References:** report §5 "Процесс добавления нового спота", step 2.

**Tests:**
- `tests/content/validate.test.js` [CREATE] — `node:test` + `node:assert/strict`. Load the real content and expect zero errors. For each integrity rule 1–14, take a `structuredClone` of the demo spot, introduce one defect, and assert that exactly the expected `code` appears (never the message text). Defects: wrong folder; unknown topic; unknown ruleset; seat numbering gap; hero not alive; alive seat with 4 fouls; killed seat without a `killed` event; killing an already eliminated seat; event after `phase.number`; vote before nomination on the same day; unknown tag; tag with wrong arg count; vote target not nominated today; vote target dead; `nominate` action in a `vote` question; missing evaluation for option C; extra evaluation key; no `best` grade; `peaceful` with checks; sheriff checking himself; `mafia` with 1 partner; `trueRoles` with 3 mafia; wrong `formatVersion`; a dead seat in ballots; a voter in two ballots; an alive seat missing from a vote; a nomination by a dead seat; `bestMove.by` not killed that night. Positive case: a clone with a second `vote` event on day 3 (popil re-vote between 9 and 6) passes. Also: schema rejects an unknown top-level field, `difficulty: 4`, and a `grade: "great"`; a `publicLog` event `{ type: "vote", day: 1 }` without `ballots` yields exactly one schema error (discriminator works); duplicate ids across two spots; a JSON parse error is reported as `JSON_PARSE`, not thrown; a stray `content/spots/peaceful/x.json` is reported as `UNEXPECTED_FILE` (the loader takes the content root as a parameter so tests can use a temporary directory).
- `tests/content/schema-enums.test.js` [CREATE] — Guard against drift between `web/js/spot/format.js` and the static schema (review 4.5): the `enum` of `status`, `layer`, `hero.role`, `phase.stage`, `evaluation[].grade` and the target-action `type` deep-equal `STATUSES`, `LAYERS`, `ROLES`, `STAGES`, `GRADES`, `TARGET_ACTIONS`; the `id` pattern contains every role; `formatVersion.const === SPOT_FORMAT_VERSION`.

**Verification:**
- Operator: `npm install` (npm is already installed).
- `npm run check` → `OK: 1 spots (0 public)`, exit code 0.
- `npm test` → all tests pass.
- `npm run test:coverage` → `scripts/lib/**` ≥ 80% lines/branches/functions.
- Open the prototype exactly as before (`web/trainer.html`): unchanged.
- In VS Code, open the demo spot and change `grade` to an invalid value: the editor flags it via `$schema`.

---

## Stage 2: Build Pipeline and Local Dev Server

**Covers:** M-2 (build part), M-9 (build tests)
**Description:**
Adds `npm run build`. It validates content (it refuses to build on any error), splits each spot into a public file (with rendered speech-tag texts) and an analysis file with a content hash in the name, generates `index.json`, and copies `web/` plus data into the output directory. The output is written to a temporary sibling directory and swapped in only on success, so a failed build never leaves a half-written `dist/`. The default build includes only spots with a status in `PUBLIC_STATUSES`. `npm run dev` builds with drafts, serves `dist/` locally over HTTP and rebuilds on every change in `content/` or `web/`; this server is the prerequisite for ES modules and `fetch` in later stages (AD-2 note). The web prototype is copied as is and works from `dist/` (it does not use the data yet), so the system stays working.

**What, Where, and How:**

- **File:** `web/js/spot/template.js` [CREATE]
  - **Action:** Add the single placeholder engine shared by the build and the frontend (review §5: no second implementation in `strings.js`).
  - **Where:** new file; pure ES module, no DOM (same import rule as `format.js`).
  - **Details:** `export function fillTemplate(template, params)` replaces every `{name}` with `String(params[name])`; a placeholder without a param throws `Error("Missing template param: name")`. Arrays are not joined here: callers pass a ready string, so list separators stay with the caller («, » for tag lists, « · » for centre texts).
  - **References:** review §5 (duplicate template engines).

- **File:** `scripts/lib/split.js` [CREATE]
  - **Action:** Add the spot/analysis split, including speech-tag text rendering (moved here from Stage 3 — review §5, former Risk 10).
  - **Where:** new file.
  - **Details:**
    - `export const ANALYSIS_FIELDS = Object.freeze(["evaluation", "explanation", "trueRoles"]);`
    - `export function toAnalysis(spot)` → `{ id, version, evaluation, explanation, trueRoles: spot.trueRoles ?? null }`. Keys are always built in this fixed order, so the hash does not depend on the key order of the source file.
    - `export function analysisFileName(analysis)` → `analysis/<id>.<first 12 hex of sha256(JSON.stringify(analysis))>.json` (`node:crypto`).
    - `export function renderTag(tag, tagsById)`: `fillTemplate` with the template from `tags.json`, `{seat}` → the single arg, `{list}` → args joined with «, ». An unknown tag id throws (integrity rule 7 has already rejected it, so this is a programming error).
    - `export function toPublicSpot(spot, { topics, rulesets, tags }, analysisFile)` → a new object without `$schema`, `author` and `ANALYSIS_FIELDS`. `topic` becomes `{ slug, title }` (resolved from `topics` by `(hero.role, slug)`), `ruleset` becomes `{ id, title }`, `speechTags` become `spot.speechTags.map(t => ({ ...t, text: renderTag(t, tagsById) }))`, and `analysisFile` is added.

    All functions are pure and return new objects (immutability rule).
  - **References:** AD-7 "Split (Q-3/Q-9)"; AD-4 (display text derived, not stored in the authored file); report §7 Caching (hashed name → long cache).

- **File:** `scripts/lib/index-builder.js` [CREATE]
  - **Action:** Add `export function buildIndex(spots)` and `export function selectSpots(spots, includeDrafts)`.
  - **Where:** new file.
  - **Details:**
    - `buildIndex` returns `{ formatVersion: SPOT_FORMAT_VERSION, spots: [{ id, version, status, role: hero.role, topic, difficulty, layer }] }`, sorted by `role`, `topic`, `id`. `status` is kept: the frontend uses it to exclude `disputed` from new sessions and to label it.
    - `selectSpots` returns every spot when `includeDrafts`, otherwise only those with `PUBLIC_STATUSES.includes(status)`.
  - **References:** AD-7 (index fields); review 2.4.

- **File:** `scripts/lib/paths.js` [MODIFY]
  - **Action:** Add build-related constants.
  - **Where:** after `DIST_DIR` (Stage 1).
  - **Details:** `export const DEV_ONLY_PAGES = Object.freeze(["styleguide.html"]);` (used by the build filter and the dev server in Stage 6). `export function resolveOutDir(arg)`:
    - no `--out` → `DIST_DIR`;
    - otherwise `path.resolve(arg)`; accepted only if it equals `DIST_DIR` or `path.relative(os.tmpdir(), resolved)` is non-empty, does not start with `..` and is not absolute;
    - everything else (`.`, `..`, the project root or any ancestor of it, `content/`, an empty value) throws `Error("Refusing --out outside dist/ or the temp dir: <path>")`.
  - **References:** review 2.1.

- **File:** `scripts/build.mjs` [CREATE]
  - **Action:** Add the build CLI.
  - **Where:** new file.
  - **Details:**
    1. Parse flags with `node:util` `parseArgs({ options: { drafts: { type: "boolean" }, out: { type: "string" } }, strict: true })` — an unknown flag throws and the process exits 1. `out = resolveOutDir(values.out)`; a rejected path exits 1 before any filesystem write.
    2. Load and validate as in `check.mjs`. On any error, print it and exit 1 without touching the output directory.
    3. `tmp = out + ".tmp"`; `fs.rm(tmp, { recursive: true, force: true })` (a leftover from a crashed build; `tmp` is derived from an already validated `out`, never from raw input).
    4. `fs.cp(WEB_DIR, tmp, { recursive: true })`.
    5. Write `tmp/data/topics.json` (the topics array), `tmp/data/spots/<id>.json` (public spot), `tmp/data/analysis/<id>.<hash>.json`, and `tmp/data/index.json` (index of the selected spots).
    6. Swap: `fs.rm(out, { recursive: true, force: true })`, then `fs.rename(tmp, out)`.
    7. Print a summary: `Built N spots (mode: public|drafts) → <out>`.

    Keep `main()` under 50 lines by delegating to `writeJson(path, data)`, `selectSpots` (from `index-builder.js`) and `writeSpot(spot, ctx)`.
  - **References:** AD-7; R-15 (only public statuses in the default build); review 2.1, 2.4, §5 (atomic output).

- **File:** `scripts/lib/static-path.js` [CREATE]
  - **Action:** Add the pure request-path resolver used by the dev server (review 3.6, 3.10).
  - **Where:** new file.
  - **Details:** `export function resolveRequestPath(rootDir, rawPathname, exists)` → `{ status: 200, file } | { status: 400 } | { status: 403 } | { status: 404 }`; `exists(file)` is injected (sync `fs.statSync` wrapper in the server, a `Set` in tests).
    1. `decodeURIComponent` inside `try`; `URIError` → 400. A decoded path containing `\0` → 400.
    2. `candidate = path.resolve(rootDir, "." + decoded)`; `rel = path.relative(rootDir, candidate)`; if `rel` starts with `..` or `path.isAbsolute(rel)` → 403 (unlike a `startsWith` check, this rejects a sibling such as `dist-evil/`).
    3. Directory (or `/`) → `<dir>/index.html`.
    4. No extension and no such file → try `candidate + ".html"` (mirrors Cloudflare Pages «pretty URLs», so in-app links such as `trainer?spot=…` work the same locally and in production).
    5. Missing → 404.
  - **References:** review 3.6, 3.10; `rules/common/security.md` (input validation).

- **File:** `scripts/serve.mjs` [CREATE]
  - **Action:** Add a minimal static server for `dist/`.
  - **Where:** new file.
  - **Details:**
    - `node:http`; host `127.0.0.1`; port `Number(process.env.PORT) || DEFAULT_PORT` (`DEFAULT_PORT = 8000`).
    - MIME map for `.html .js .css .json .woff2 .svg .txt`; unknown extensions → `application/octet-stream`.
    - Every request goes through `resolveRequestPath(DIST_DIR, new URL(req.url, "http://x").pathname, exists)`; only `GET`/`HEAD`, others → 405. Each handler body is wrapped in `try/catch` → 500 with the error logged, so one bad request never kills the server.
    - Exports `startServer({ port })` (used by `dev.mjs`) and runs it when executed directly.
    - Print the URL on start.
  - **References:** AD-2 note (ES modules and `fetch` don't work over `file://`).

- **File:** `scripts/dev.mjs` [CREATE]
  - **Action:** Add the dev entry: build with drafts, then serve (review 4.3).
  - **Where:** new file.
  - **Details:** Runs the build `main({ drafts: true })` (exported from `build.mjs`; the CLI part of `build.mjs` only runs when executed directly). On a validation error it prints the errors and exits 1, so `node --watch` waits for the next save. On success it calls `startServer()`. The process is restarted by `node --watch-path`, verified to work with Node v22.22.1 on this Linux host.
  - **References:** Q-2 (author workflow); review 4.3.

- **File:** `package.json` [MODIFY]
  - **Action:** Add scripts.
  - **Where:** `scripts` object (Stage 1).
  - **Details:** `"build": "node scripts/build.mjs"`, `"build:drafts": "node scripts/build.mjs --drafts"`, `"serve": "node scripts/serve.mjs"`, `"dev": "node --watch-path=content --watch-path=web scripts/dev.mjs"`. `dist/` is not watched, so a rebuild never triggers itself.
  - **References:** report §5 step 3 (local preview with drafts).

- **File:** `.gitignore` [MODIFY]
  - **Action:** Add `dist/` and `dist.tmp/`.
  - **Where:** end of file.
  - **Details:** Build artifacts, never edited by hand (report §5).
  - **References:** —

**Tests:**
- `tests/build/split.test.js` [CREATE] — On the demo spot: `toPublicSpot` contains no `evaluation`/`explanation`/`trueRoles`/`author`/`$schema`, resolves `topic.title === "Попил 3-х"` and `ruleset.title === "ФИИМ"`, and does not mutate its input (deep-equal to a pre-call clone). Speech tags: 6's day-2 `check_black` has `text === "Проверка 9: чёрный"`, 5's `version` reads «Видит чёрными 3, 9»; `renderTag` throws on an unknown tag id. `analysisFileName` is stable for equal input, unchanged when the source spot has its `evaluation`/`explanation` keys in a different order, and changes when a grade changes. `toAnalysis` sets `trueRoles: null` when absent. `fillTemplate` throws on a missing param.
- `tests/build/index-builder.test.js` [CREATE] — Index fields and sort order. A `published` + `disputed` + `draft` + `review` set: `selectSpots` without drafts returns the published and the disputed spot; with drafts, all four.
- `tests/build/static-path.test.js` [CREATE] — `resolveRequestPath`: `/` → `index.html`; `/trainer` → `trainer.html`; `/data/index.json` → 200; `/..%2fpackage.json` → 403; `/%E0%A4%A` → 400; a path with `%00` → 400; a sibling-prefix path that resolves to `<root>-evil/x` → 403; missing file → 404. `resolveOutDir`: no flag → `DIST_DIR`; a path inside `os.tmpdir()` → accepted; `.`, `..`, the project root, `content` and `os.tmpdir()` itself → throw.

**Verification:**
- `npm run build` → `Built 0 spots (mode: public)`; `dist/data/index.json` has an empty `spots` array; `dist/trainer.html` exists; no `dist.tmp/` remains.
- `node scripts/build.mjs --out=.` and `node scripts/build.mjs --foo` → exit 1, the project tree is unchanged.
- `npm run dev` → open `http://127.0.0.1:8000/trainer.html` and `http://127.0.0.1:8000/trainer`: the prototype renders as before (still from `spot-data.js`). `http://127.0.0.1:8000/data/index.json` lists `peaceful-popil-3-001`, and its `data/spots/…json` has no `evaluation` and has `speechTags[].text`. Edit the demo spot's `question.hint` and save: the server restarts and the new text is in `data/spots/…json`. Break the spot (`difficulty: 4`) and save: the errors are printed and the server waits; fix it and it comes back.
- `curl -i 'http://127.0.0.1:8000/..%2fpackage.json'` → 403, never file contents; `curl -i 'http://127.0.0.1:8000/%E0%A4%A'` → 400 and the server keeps running.
- `npm test` passes.

---

## Stage 3: Shared Frontend Modules (strings, normalizer, repository, history)

**Covers:** M-3, M-9 (normalizer tests)
**Description:**
Adds the pure ES modules every screen will use:
- the UI string dictionary;
- the normalizer, which builds the display model from the public spot: seat marks, protocol rows, centre text, option heads;
- the analysis model builder;
- the repository (`loadIndex/loadSpot/loadAnalysis/loadTopics`) with boundary validation;
- the answer-history store over `localStorage`.

No page imports them yet, so the running UI is unchanged. Each module can be tested in Node because none of them touch the DOM at import time.

**What, Where, and How:**

- **File:** `web/js/strings.js` [CREATE]
  - **Action:** Add the single UI dictionary (Russian only, Q-7) and a template helper.
  - **Where:** new file.
  - **Details:** `export { fillTemplate as format } from "./spot/template.js";` — the one placeholder engine from Stage 2, not a second implementation (review §5). Frozen maps:
    - `ROLE_LABEL` (Мирный/Шериф/Мафия/Дон).
    - `ROLE_BOX` — texts from `web/js/spot-data.js:5-8`.
    - `GRADE_LABEL` (best «Лучший», ok «Приемлемый», slip «Неточность», err «Ошибка», blunder «Грубая ошибка»; `concept.md` §7.1).
    - `LAYER_LABEL` («Ответ: рассчитано» / «Ответ: экспертное мнение»).
    - `STAGE_LABEL` (Речи/Выставление/Голосование/Ночь/Лучший ход).
    - `PERIOD_LABEL` (День/Ночь).
    - `ACTION_HEAD` (vote «Голосовать в {seat}», nominate «Выставить {seat}», shoot «Стрелять в {seat}», check «Проверить {seat}», bestMove «ЛХ: {list}»).
    - `LOG` (zeroNightLabel «договорка», zeroNightText «Мафия договаривается. Шериф и дон знакомятся с ведущим.», nominated «выставл.», voted «голос.», result «итог», shot «отстрел», miss «Промах», killed «Убит {seat}», left «Ушёл {seat}», removed «Удалён {seat}», bestMove «ЛХ {seat}», speech «речь {seat}», nominationItem «{target} (выставил {by})», ballot «за {target}: {voters}»).
    - `SEAT_NOTE` (killed «убит · Н{n}», voted «ушёл · Д{n}», removed «удалён · Д{n}»).
    - `CENTER` (vote «На голосовании: {list}», nominated «Выставлены: {list}», noNominations «Выставлений нет», alive «В игре {alive} из {total}»).
    - `NOW` («Сейчас: {stage}.», «Сейчас: {stage}. Кандидаты: {list}.»).
    - `UI` — header, session and analysis labels: «Спот {i} из {n}», «Сложность», «Критический круг», «Вы: », «Следующий спот», «Завершить», «Ещё раз», «Отметить спорным», «В библиотеку темы», «Как было на самом деле», «Оценки вариантов» (`evalsTitle`), «Черновик · разбор не проверен экспертом.» (`draftDisclaimer`), «Разбор оспаривается и будет перепроверен.» (`disputedBanner`), «Выставлены по порядку: {list}», analysis headings Принцип/Расчёт/Типичная ошибка, «Пропустить спот» (`skip`), `disputedMark` «оспаривается», load-error messages: `badLink`, `notFound` «Спот не найден», `network` «Не удалось загрузить данные», `staleSpot` «Спот обновлён — перезагрузите страницу», `reloadPage` «Вышла новая версия тренажёра — перезагрузите страницу», `generic`.
  - **References:** AD-12; existing hardcoded strings `web/js/render.js:122`, `web/js/trainer.js:61`, `web/trainer.html:23-36`.

- **File:** `web/js/config.js` [CREATE]
  - **Action:** Add runtime constants.
  - **Where:** new file.
  - **Details:** `export const DATA_ROOT = "data/";` `export const STORAGE_PREFIX = "mafia-trainer:";` `export const FEEDBACK_ISSUES_URL = "";` (operator fills it in; an empty string hides the link — Q-8). `export const MAX_SESSION = 50;` `export const DEFAULT_SESSION = 10;` — the single session-size limit for both `trainer/session.js` (URL parsing) and `select/pick.js` (review §5: previously 100 vs 50).
  - **References:** `localStorage` prefix convention `web/js/trainer.js:8`.

- **File:** `web/js/ui/dom.js` [CREATE]
  - **Action:** Extract the `el(tag, className, text)` helper.
  - **Where:** new file; move the body of `el` from `web/js/render.js:10-19` (unchanged semantics, `textContent` only).
  - **Details:** `export function el(tag, className, text)`.
  - **References:** report §6.2 DOM render/XSS; R-5.

- **File:** `web/js/spot/protocol.js` [CREATE]
  - **Action:** Add `export function buildProtocol(spot)` → `[{ title, isDay, rows: [{ label, text, isResult }] }]`.
  - **Where:** new file.
  - **Details:**
    - Always starts with the «Ночь 0» block (`LOG.zeroNight*`).
    - Each day N block, in order:
      1. Speech rows: consecutive `speechTags` of the same speaker collapse into one row, label `речь {speaker}`, tag texts joined with «; ».
      2. One `выставл.` row from that day's `nomination` events (in log order).
      3. One `голос.` row per `vote` event, in log order (ballots joined with « · »); a popil re-vote therefore appears as a second `голос.` row.
      4. One `итог` result row per `eliminated` event (several on a raise-all day).
    - Each night N block: an `отстрел` result row (`killed`/`miss`), then a `ЛХ {by}` row.
    - Day blocks are omitted for days after `phase.number`; the night block of `phase.number` is included only when `phase.period === "night"`.
    - Speech texts are read from `speechTags[].text`, which the Stage 2 build embeds into the public spot (`renderTag` in `scripts/lib/split.js`), so the frontend never fetches `tags.json`.
  - **References:** prototype protocol shape `web/js/spot-data.js:49-71` and renderer `web/js/render.js:130-144`.

- **File:** `web/js/spot/normalize.js` [CREATE]
  - **Action:** Add `export function toViewModel(spot)` (input: the public spot from Stage 2).
  - **Where:** new file; logic replaces `MARK_TEXT`/`ROLE_BADGE`/`ROLE_NAME` usage in `web/js/render.js:21-29` and the `reveal` lookup in `web/js/render.js:31-33`.
  - **Details:** Returns a frozen object:
    - `{ id, version, status, heroSeat, heroRole, roleLabel, roleBox, topic: {slug, title}, rulesetTitle, phaseLabel, difficulty, layerLabel, criticalRound, center: {kicker, main, sub}, seats, order, question: {text, hint}, options: [{key, head, text}], protocol, now }`.
    - `seats`: `[{ n, out: null|"night"|"day", note, me, sheriff, focus, fouls, marks: [{kind, n?}], known: null|"mafia"|"don"|"red"|"black"|"sheriff" }]`.

    Helpers, each < 50 lines:
    - `seatOut(seat)`: `killed` → `"night"`, `voted`/`removed` → `"day"`; `note` from `SEAT_NOTE` + the matching event's day/night number.
    - `claims(spot)`: speakers with `claim_sheriff` → `sheriff: true`.
    - `checkMarks(spot)`: `check_black`/`check_red` by X on T → mark `{kind: "black"|"red", n: X}` on T.
    - `orderMarks(spot)`: current-day nominations in log order → `{kind: "order", n: i+1}` on the target.
    - `lhMarks(spot)`: `bestMove.seats` → `{kind: "lh"}`.
    - `knownRoles(spot)`:
      - sheriff checks → `red`/`black`;
      - partners → `mafia`/`don`, and the hero's own role when the hero is mafia/don;
      - don checks `sheriff` → `"sheriff"`, `notSheriff` → `"red"`.
    - `focus` from `question.focusSeats`.
    - `order`: list of current-day nomination targets.
    - `center.kicker = phaseLabel` («День 3 · Голосование»).
    - `center.main`: stage `vote` → `CENTER.vote`; `nomination`/`speeches` → `CENTER.nominated` or `noNominations`; otherwise `STAGE_LABEL`.
    - `center.sub = CENTER.alive`.
    - `now`: from `NOW` using the lower-case stage label and `order`.
    - `options[].head`: from `ACTION_HEAD`, or `action.label` for `free`.

    For the demo spot, the output must reproduce the prototype display: marks per `web/js/spot-data.js:23-32`, `order [9,6,3]`, centre «На голосовании: 9 · 6 · 3» / «В игре 6 из 10».
  - **References:** AD-4, AD-5; report §6.5 (own checks differ from claims: `known` vs `marks`); R-8.

- **File:** `web/js/spot/analysis.js` [CREATE]
  - **Action:** Add `export function toAnalysisModel(view, analysis, chosenKey)`.
  - **Where:** new file; replaces the data logic of `buildAnalysis` in `web/js/trainer.js:60-96`.
  - **Details:** Throws if `analysis.id !== view.id` or `analysis.version !== view.version`. Returns:
    - `answerHead`;
    - `grade`, `gradeLabel`;
    - `rows: [{ key, head, grade, gradeLabel, comment }]`, sorted by `GRADES` rank, then by key;
    - `bestKeys`;
    - `explanation: [{ heading, text }]` — only the present fields, in the order principle → calculation → typicalMistake (`concept.md` §7.2);
    - `trueRoles: [{ seat, roleLabel }] | null`.

    No percentages, no Δ (Q-10).
  - **References:** `concept.md` §7.2, §9.2; R-14 (true roles only in the analysis).

- **File:** `web/js/data/repository.js` [CREATE]
  - **Action:** Add the data access module.
  - **Where:** new file.
  - **Details:**
    - `export class DataError extends Error` with a user-facing `message` from `UI` strings plus a `cause`.
    - `export function createRepository(fetchFn = globalThis.fetch.bind(globalThis))` returns `{ loadIndex, loadTopics, loadSpot, loadAnalysis }`.
    - `loadIndex()`: GET `DATA_ROOT + "index.json"`, memoized for the module lifetime. Validates `Array.isArray(spots)` and `formatVersion`: greater than `SPOT_FORMAT_VERSION` → `DataError(UI.reloadPage)` (new data, cached old JS — review §5); any other mismatch → `DataError(UI.generic)`.
    - `loadTopics()`: GET `topics.json`; validates that it is an array.
    - `loadSpot(id)`: whitelist — `id` must be present in `loadIndex()` (R-9, report §7 input validation), otherwise `DataError(UI.notFound)`. GETs `spots/<id>.json` and validates `formatVersion` (same newer-version rule as the index), `id`, `version`, `status`, `analysisFile`, an array `seats` of length 10, and a non-empty array `options`.
    - `loadAnalysis(spot)`: GET `spot.analysisFile` only if it matches `/^analysis\/[a-z0-9-]+\.[0-9a-f]{12}\.json$/`. Validates that `evaluation` is an array. HTTP 404 here means the page outlived a deploy (the build replaced the hashed file — review 3.2) → `DataError(UI.staleSpot)`.

    Other non-OK HTTP responses, network failures and JSON errors are wrapped in `DataError(UI.network)` with the original error as `cause` (never swallowed).
  - **References:** AD-9; R-7, R-10; Q-9 (`loadAnalysis` is called only after answering — enforced by the caller in Stage 4).

- **File:** `web/js/data/history.js` [CREATE]
  - **Action:** Add the answer history store.
  - **Where:** new file.
  - **Details:**
    - `const HISTORY_KEY = STORAGE_PREFIX + "history"; const MAX_ENTRIES = 1000;`
    - `export function createHistory(storage = globalThis.localStorage)` returns `{ list, record, stats }`. Callers always name the instance `answerLog`, never `history`, so `window.history` is not shadowed (review §5).
      - `list()`: parses the stored array. On parse error or missing storage, returns `[]`; malformed entries are filtered out.
      - `record({ spotId, version, choice, grade })`: re-reads storage, appends `{ ...entry, at: new Date().toISOString() }` to a new array, trims it to the last `MAX_ENTRIES`, and writes it. Every attempt is recorded, including repeats after «Ещё раз». A storage exception is caught and reported via `console.warn` (private mode; the prototype's handling is in `web/js/trainer.js:32-33`). A module comment states the concurrency contract: two tabs writing at once → last write wins; accepted for the MVP (review 3.5).
      - `stats()`: returns `{ answered, best }`, where `answered` = number of unique `(spotId, version)` pairs and `best` = how many of those were answered `best` on the **first** attempt (review 3.4). Repeats do not inflate either number.
  - **References:** Q-4; AD-9; report §6.2 Frontend state (`try/catch` around `localStorage`).

**Tests:**
- `tests/helpers/fixtures.js` [CREATE] — `loadDemoPublicSpot()` / `loadDemoAnalysis()`: read the demo spot file and run `toPublicSpot`/`toAnalysis` from `scripts/lib/split.js` (shared by every web test).
- `tests/web/normalize.test.js` [CREATE] —
  - The demo view model matches the prototype data in `web/js/spot-data.js:22-34`: per-seat marks, out/notes, fouls, sheriff claims on 6 and 9, focus on 3/6/9, `order`, centre texts, `now` «Сейчас: голосование. Кандидаты: 9, 6, 3.», option heads «Голосовать в 9/6/3».
  - Variants built from clones: sheriff hero with checks → `known` red/black; mafia hero → partners + self `known`; don checks → `sheriff`/`red`; stage `nomination` centre text; `free` option uses its label; `removed` seat note.
  - The input is not mutated.
- `tests/web/protocol.test.js` [CREATE] — The demo protocol has blocks «Ночь 0», «День 1», «Ночь 1», «День 2», «Ночь 2», «День 3»; Day 2's first row is «речь 6» — «Вскрылся шерифом; Проверка 9: чёрный»; the Day 1 vote row text matches `spot-data.js:53`; result flags are set on «Ушёл 8» / «Убит 2»; a `miss` event renders «Промах».
- `tests/web/analysis.test.js` [CREATE] — Choosing A on the demo: grade `blunder`, rows ordered B, C, A, `bestKeys ["B"]`, 3 explanation blocks; version mismatch throws; `trueRoles` mapping; no comment → `comment: null`.
- `tests/web/repository.test.js` [CREATE] — With a stubbed `fetchFn`: the index is memoized (one call); an id not in the index → `DataError`; HTTP 500 → `DataError` with `UI.network`; HTTP 404 on the analysis file → `UI.staleSpot`; `formatVersion` greater than known → `UI.reloadPage`; a rejected `fetch` → `DataError` with `cause`; a malicious `analysisFile` (`../x.json`, `https://…`) is rejected without a fetch.
- `tests/web/history.test.js` [CREATE] — With an in-memory storage stub: `record` → `list` round-trip; trimming to `MAX_ENTRIES`; corrupted JSON → `[]`; `setItem` throwing → no exception; `stats` with repeats: answering the same spot `slip` then `best` → `{ answered: 1, best: 0 }`; a new `version` of the same spot counts separately; two `createHistory` instances over one storage stub writing in turn → the second write keeps the first one's entry (re-read before write), documenting last-write-wins only for truly concurrent writes.

**Verification:**
- `npm test` passes; `npm run test:coverage` ≥ 80% on `web/js/spot/**`, `web/js/data/**` and `scripts/lib/**`.
- `npm run dev` → the prototype is unchanged (no page imports the new modules yet).

---

## Stage 4: Spot Screen on ES Modules and Content Data

**Covers:** M-5, M-9 (Playwright smoke), Q-4 (history writes), Q-8 (dispute link)
**Description:**
Rewrites the spot screen to load real content through the repository. The screen is addressed by URL: single spot `trainer?spot=<id>`, or session `trainer?s=<id>,<id>,…&i=<n>` (extensionless, matching Cloudflare Pages «pretty URLs» and `serve.mjs` — review 3.10; `trainer.html?…` keeps working through the platform redirect). The header, question and options render from the view model. Analysis is fetched only after «Ответить». The analysis dialog shows, for every option, the author's grade and comment, the explanation, true roles (if present), «Следующий спот» (session mode), «Отметить спорным» (when configured) and a status note: the draft disclaimer for `draft`/`review`, the disputed banner for `disputed`. The answer is recorded in history. A load error in session mode offers «Пропустить спот». The global `window.SPOT` and the three classic scripts are removed.

**What, Where, and How:**

- **File:** `web/trainer.html` [MODIFY]
  - **Action:** Make the page data-driven and switch to a module entry.
  - **Where:**
    - Header `.topbar`, lines 20–38.
    - Legend role items, lines 56–59.
    - Decision section, lines 89–102.
    - Analysis dialog, lines 113–128.
    - Scripts, lines 130–132.
  - **Details:**
    - Line 23: `<p class="topbar__topic"><span id="topic-role"></span> · <span id="topic-title"></span></p>`.
    - Lines 24–27: progress block gets `id="progress-wrap" hidden`, text `<span id="progress-text"></span>`, and a progressbar without the inline `style="--p:35"` and without fixed `aria-valuenow`/`aria-valuemax`. These are set from JS through `style.setProperty` and `setAttribute` (CSP-friendly, Stage 6).
    - Lines 31–36: chips with ids — `chip-ruleset`, `chip-phase`, `role-chip` (kept), a difficulty chip `#chip-difficulty` (dots generated), `chip-layer`, and `chip-critical` (`hidden` unless `criticalRound`). Literal texts are removed.
    - Line 22: brand link stays `styleguide.html` in this stage (switched in Stage 5).
    - Lines 58–59: `data-for="sheriff"` on the red item becomes `data-for="sheriff don"`. After line 57, add `<li data-for="don"><span class="seat seat--red"><i class="seat__role seat__role--sheriff">Ш</i></span><span>Проверен вами: шериф</span></li>`.
    - Line 91: `<h2 id="q-title"></h2>`.
    - Line 96: `<p class="decision__hint" id="q-hint"></p>`.
    - Inside `<main class="spot">`, add `<div class="load-error" id="load-error-box" hidden><p id="load-error" role="alert"></p><a class="btn btn--ghost" id="skip" hidden>Пропустить спот</a></div>`. `#skip` is shown only in session mode when there is a next spot (review 3.3).
    - Line 115: eyebrow → «Разбор».
    - Line 120: `#bars` is replaced by `<h3 id="evals-title">Оценки вариантов</h3><ol class="evals" id="evals" aria-labelledby="evals-title"></ol>` (review §5: a heading for screen-reader navigation).
    - After line 121: add `<section class="true-roles" id="true-roles" hidden aria-labelledby="true-roles-title"><h3 id="true-roles-title">Как было на самом деле</h3><ul id="true-roles-list"></ul></section>`.
    - Lines 122–126: actions become
      - `<a class="btn" id="next" hidden>Следующий спот</a>`
      - `<button class="btn btn--ghost" type="button" id="reset">Ещё раз</button>`
      - `<button class="btn btn--ghost" type="button" id="analysis-close">Закрыть</button>`
      - `<a class="btn btn--ghost" id="dispute" target="_blank" rel="noopener noreferrer" hidden>Отметить спорным</a>`

      The «Стайлгайд» link (line 125) is removed.
    - Line 127: `<p class="disclaimer" id="disclaimer" hidden></p>`.
    - Lines 130–132: replaced by `<script type="module" src="js/trainer/main.js"></script>`.
  - **References:** report §4.2 (containers kept: `#board`, `#options`, `#log-scroll`, `#explain`); AD-12; `concept.md` §9.2 (buttons).

- **File:** `web/js/trainer/session.js` [CREATE]
  - **Action:** Add pure URL-state parsing.
  - **Where:** new file.
  - **Details:**
    - `export function parseLocation(search)` → `{ mode: "single", spotId } | { mode: "session", ids, index } | { mode: "invalid" }`:
      - `spot` → single;
      - `s` (comma-separated ids, each matching `/^[a-z0-9-]+$/`, at most `MAX_SESSION` from `web/js/config.js`) plus `i` (integer within range) → session;
      - anything else → invalid.
    - `export function nextHref(loc)` → `trainer?s=…&i=<index+1>`, or `null` on the last spot or in single mode.
    - `export function progress(loc)` → `{ current, total } | null`.

    Ids are later whitelisted against the index by the repository (`loadSpot`).
  - **References:** AD-8; R-9; existing URL read `web/js/render.js:31-33` (replaced).

- **File:** `web/js/trainer/render.js` [CREATE]
  - **Action:** Port the rendering from `web/js/render.js` into exported functions taking the view model.
  - **Where:** new file; sources `web/js/render.js:35-43` (`applyRole`), `45-53` (`seatLabel`), `55-95` (`renderSeat`), `97-108` (`renderBoard`), `110-128` (`renderOptions`), `130-144` (`renderProtocol`).
  - **Details:**
    - `export function renderHeader(view, progress)` — topic, chips, difficulty dots (`<i>` × 3 with `is-off`), progress (`style.setProperty("--p", …)`, `aria-valuenow`/`aria-valuemax`, «Спот {i} из {n}»), `document.title`.
    - `export function applyRole(view)` — `role-chip` «{label}, №{seat}», `role-box`, and the `[data-for]` filter by `view.heroRole`.
    - `export function renderBoard(view)` — same DOM as before; reads `seat.known` instead of `revealed[seat.n]`; `known === "sheriff"` → class `seat--red` + badge `seat__role--sheriff` «Ш»; marks text via the local `MARK_TEXT` (kept from `web/js/render.js:21-26`).
    - `export function renderQuestion(view)` — `#q-title`, `#q-hint` (hidden when empty), `#order` (hidden when `order` is empty).
    - `export function renderOptions(view)` — the head text comes from `opt.head` (fixes the hardcoded «Голосовать в», `render.js:122`). The `option__grade` span starts empty and is filled after the answer.
    - `export function renderProtocol(view)`.
    - `export function showLoadError(message, skipHref = null)` — fills `#load-error`, shows `#load-error-box`; when `skipHref` is set, shows `#skip` with that `href`.

    Every function uses `el` from `web/js/ui/dom.js`; no `innerHTML`.
  - **References:** report §6.1 (reference implementation); §6.2 naming/DOM/dynamic-style conventions.

- **File:** `web/js/trainer/interact.js` [CREATE]
  - **Action:** Port the interaction from `web/js/trainer.js` as `export function initInteraction({ view, onAnswer })`.
  - **Where:** new file; sources:
    - legend `web/js/trainer.js:23-46` (unchanged, `LEGEND_KEY` now `STORAGE_PREFIX + "legend-hidden"`);
    - selection `49-54`;
    - answer/reset `102-130`;
    - listeners `132-138`;
    - keyboard `140-147`;
    - wheel `149-158`.
  - **Details:**
    - `answer()` becomes `async`: it disables `#submit`, then `await onAnswer(selectedKey)`, which returns the analysis model. Next it marks options (`option--best` for every key in `bestKeys`), fills each option's `.option__grade` (class `grade grade--<g>`, text `gradeLabel`), calls `renderAnalysis(model)` and opens the dialog. On error it re-enables submit and shows the load-error text.
    - `renderAnalysis(model)` replaces `buildAnalysis` (`web/js/trainer.js:60-96`):
      - verdict from `answerHead`/`grade`;
      - `#evals` — one `<li class="eval" style --grade-color via setProperty>` per row: `<b>` key + head, a `grade` span, and an optional `<p class="eval__comment">`;
      - `#explain` — h3/p pairs;
      - `#true-roles` — shown only when `trueRoles` is present.
    - `reset()` also clears the `.option__grade` text.
    - Keyboard: valid keys are `view.options` keys (A–E) instead of a fixed DOM query.
  - **References:** report §6.2 Frontend state & Accessibility; Q-9 (analysis loaded after answering).

- **File:** `web/js/trainer/main.js` [CREATE]
  - **Action:** Add the page entry.
  - **Where:** new file.
  - **Details:**
    1. `parseLocation(location.search)`; `invalid` → `showLoadError(UI.badLink)`.
    2. `repo = createRepository()`; `spot = await repo.loadSpot(id)`; `view = toViewModel(spot)`.
    3. Render the header, role, board, question, options and protocol.
    4. Status note in `#disclaimer`: `status === DISPUTED` → `UI.disputedBanner`; any other status except `PUBLISHED` → `UI.draftDisclaimer`; `PUBLISHED` → hidden.
    5. Dispute link: when `FEEDBACK_ISSUES_URL` is set, `href = FEEDBACK_ISSUES_URL + "?" + new URLSearchParams({ title: "Спорный спот " + id + " v" + version, body: "Спот: " + id + "\nВерсия: " + version + "\n\nЧто не так:" })`.
    6. `#next`: `href = nextHref(loc)`, hidden when `null`.
    7. `answerLog = createHistory()`; `initInteraction({ view, onAnswer })`, where `onAnswer(key)` = `analysis = await repo.loadAnalysis(spot)` (fetched once and cached in a closure), then `model = toAnalysisModel(view, analysis, key)`, then `answerLog.record({ spotId: id, version, choice: key, grade: model.grade })`, then return `model`.

    Wrap everything in `try/catch (DataError)` → `showLoadError(err.message)`; passing `nextHref(loc)` as `skipHref` in session mode. Unexpected errors are logged with `console.error` and `UI.generic` is shown.
  - **References:** AD-9 (screens only use the repository); Q-4, Q-8, Q-9.

- **File:** `web/css/trainer.css` [MODIFY]
  - **Action:** Replace the bars styles with an evaluation list; add load-error and true-roles styles.
  - **Where:** `.bars` rules, lines 126–128.
  - **Details:**
    - `.evals { list-style: none; margin: 0 0 var(--space-4); padding: 0; display: grid; gap: var(--space-3); }`
    - `.eval { display: grid; grid-template-columns: auto 1fr auto; gap: var(--space-1) var(--space-3); align-items: baseline; padding: var(--space-2) var(--space-3); border-left: 3px solid var(--grade-color); background: var(--surface-2); border-radius: var(--radius-card); animation: eval-in var(--duration-normal) var(--ease-out-expo) both; }`
    - `.eval__comment { grid-column: 1 / -1; margin: 0; color: var(--text-soft); font-size: var(--text-sm); }`
    - `@keyframes eval-in { from { opacity: 0; transform: translateY(4px); } }` — opacity/transform only.
    - `@media (prefers-reduced-motion: reduce) { .eval { animation: none; } }`
    - `.true-roles h3` mirrors `.explain h3` (line 129).
    - `.load-error { margin: var(--space-4); padding: var(--space-3); border: 1px solid var(--grade-blunder); border-radius: var(--radius-card); color: var(--text); display: grid; gap: var(--space-3); justify-items: start; }`
    - `.evals` heading `#evals-title` mirrors `.explain h3` (line 129).

    Tokens only (R-3).
  - **References:** `web/css/trainer.css:124-132` (overlay content block); report §6.4 (tokens, no literals).

- **File:** `web/css/components.css` [MODIFY]
  - **Action:** Add the don-check badge.
  - **Where:** after `.seat__role--red`, line 124.
  - **Details:** `.seat__role--sheriff { background: var(--violet-bg); color: var(--violet); border-color: var(--violet); }` (violet = sheriff semantics, `tokens.css` header, report §6.5).
  - **References:** `web/css/components.css:121-124`.

- **File:** `web/js/spot-data.js`, `web/js/render.js`, `web/js/trainer.js` [DELETE]
  - **Action:** Remove the legacy prototype scripts.
  - **Where:** whole files.
  - **Details:** Their content now lives in `content/spots/…` (Stage 1), `web/js/spot/*` (Stage 3) and `web/js/trainer/*`.
  - **References:** AD-11; AD-2.

- **File:** `package.json` [MODIFY]
  - **Action:** Add Playwright.
  - **Where:** `devDependencies`, `scripts`.
  - **Details:** `"@playwright/test": "^1"`; script `"test:e2e": "playwright test"`.
  - **References:** Q-5.

- **File:** `playwright.config.js` [CREATE]
  - **Action:** Add the config.
  - **Where:** project root.
  - **Details:** `testDir: "tests/e2e"`, `use: { baseURL: "http://127.0.0.1:8000" }`, `webServer: { command: "npm run build:drafts && npm run serve", url: "http://127.0.0.1:8000/data/index.json", reuseExistingServer: !process.env.CI }` (no `--watch` in tests; in CI a fresh server is always started, locally a running `npm run dev` is reused), a single project `chromium`.
  - **References:** `rules/web/testing.md` E2E shape.

- **File:** `.gitignore` [MODIFY]
  - **Action:** Add `test-results/`, `playwright-report/`.
  - **Where:** end of file.
  - **Details:** —
  - **References:** —

**Tests:**
- `tests/web/session.test.js` [CREATE] — `parseLocation`: single; session; `i` out of range → invalid; id with `/` → invalid; `MAX_SESSION + 1` ids → invalid, exactly `MAX_SESSION` → valid. `nextHref` returns an extensionless `trainer?s=…&i=1` and null on the last spot.
- `tests/e2e/trainer.smoke.spec.js` [CREATE] — For `/trainer?spot=peaceful-popil-3-001`:
  - 10 `.pos` elements; 3 `.option` elements with heads «Голосовать в 9/6/3»; `#q-title` reads «В кого голосуете?»;
  - before answering, no request to `/data/analysis/` (`page.on("request")`);
  - press `B`, click `#submit` → `#analysis` is open; `#verdict-grade` reads «Лучший»; `#evals li` count is 3; `#disclaimer` is visible;
  - `localStorage["mafia-trainer:history"]` contains `peaceful-popil-3-001`.
  - Also: `/trainer?spot=unknown` shows `#load-error`; `/trainer?s=unknown,peaceful-popil-3-001&i=0` shows `#load-error` and a visible `#skip` pointing to `i=1`.
  - Error path (review §5): `page.route("**/data/analysis/**", r => r.fulfill({ status: 500 }))`, choose B, submit → the dialog stays closed, `#load-error` is visible, `#submit` is enabled again.

**Verification:**
- Operator: `npm install` (adds `@playwright/test`), then `npx playwright install chromium`.
- `npm test`, `npm run test:coverage` pass.
- `npm run test:e2e` passes.
- Manual, with `npm run dev`, open `/trainer?spot=peaceful-popil-3-001`:
  - the board, legend and protocol match the prototype (minor wording differences in speech rows are expected: «Вскрылся шерифом; Проверка 9: чёрный»);
  - keyboard A/B/C + Enter works;
  - the legend toggle persists;
  - the analysis shows a grade and comment list without percentages;
  - «Ещё раз» resets.
- Manual: `/trainer?s=peaceful-popil-3-001&i=0` shows «Спот 1 из 1» and hides «Следующий спот».
- `grep -rn "window.SPOT\|innerHTML" web/js` → no matches.

---

## Stage 5: Training Selection and Library Screens

**Covers:** M-6, Q-4 (history summary)
**Description:**
Adds the two remaining MVP screens.
- the selection page, served as `web/index.html` so that it is the site root on Cloudflare Pages and in `serve.mjs` with no redirect (review 2.3) (`concept.md` §9.3): role → topics (multi-select) → difficulty → count. It builds a random session from the index and navigates to the session URL; filters are kept in the URL; a one-line summary of on-device history is shown.
- `library.html`: topics grouped by role, with summary, layers and links to the topic's spots.

All in-app links are extensionless (`./`, `library`, `trainer?…`) — review 3.10.

Navigation is wired: brand link → selection; analysis gets «В библиотеку темы»; the last spot of a session shows «Завершить». The calculator is out of scope (Q-10).

**What, Where, and How:**

- **File:** `web/js/select/pick.js` [CREATE]
  - **Action:** Add pure selection logic.
  - **Where:** new file.
  - **Details:**
    - `export function filterSpots(index, { role, topics, difficulties, includeDrafts })` → entries where `role` matches; `topics` empty means all; `difficulties` empty means all; `status === PUBLISHED` unless `includeDrafts` — so `disputed` spots are never put into **new** sessions, while direct links and running sessions still open them (review 2.4).
    - `export function pickSession(entries, count, random = Math.random)` → a Fisher–Yates shuffle on a copy, `slice(0, clamp(count, 1, entries.length))`, ids only.
    - `export function parseFilters(search)` / `export function filtersToSearch(filters)`: whitelist `role` ∈ `ROLES` (default `peaceful`), topics matching the slug regex, difficulties ∈ {1,2,3}, count an integer in 1–`MAX_SESSION` (default `DEFAULT_SESSION`; both imported from `web/js/config.js`), `preview` flag.
  - **References:** AD-8; R-9; `concept.md` §9.3.

- **File:** `web/index.html` [CREATE]
  - **Action:** Add the selection page (site root).
  - **Where:** new file; head mirrors `web/trainer.html:1-15` (same Google Fonts links, replaced in Stage 6), plus `css/pages.css`.
  - **Details:** Semantic structure:
    - `<header class="topbar">` with the brand (`href="./"`) and a link to `library`.
    - `<main class="page">` containing `<form id="select-form" class="select">` with:
      - `<fieldset>` role — 4 radios labelled from `ROLE_LABEL`;
      - `<fieldset id="topic-list">` — checkboxes generated per topic of the role, each label showing the count of available spots;
      - `<fieldset>` difficulty — 3 checkboxes with the `.difficulty` dots;
      - `<label>` count — `<input type="number" min="1">`, with `max` set from the available count;
      - `<p id="available" aria-live="polite">`;
      - `<button class="btn" type="submit">Начать</button>`.
    - `<p id="history-summary">`.
    - `<p class="load-error" id="load-error" role="alert" hidden>`.
    - `<script type="module" src="js/select/main.js">`.
    - The page is entered at `/`, so every asset URL is relative to the root (`css/…`, `js/…`) exactly as in `trainer.html`.
  - **References:** R-4; components from `web/css/components.css` (chip, btn, panel, difficulty); report §6.1 (styleguide catalogue).

- **File:** `web/js/select/main.js` [CREATE]
  - **Action:** Add the selection page logic.
  - **Where:** new file.
  - **Details:**
    1. `parseFilters(location.search)`.
    2. Load the index and topics via `createRepository()`.
    3. Render topic checkboxes for the role, with counts from `filterSpots` — DOM via `el`.
    4. On any `change`: `window.history.replaceState(null, "", "?" + filtersToSearch(filters))` (written with the explicit `window.` prefix; the history store is named `answerLog` — review §5), update the available count, and disable submit when it is 0, showing «Нет опубликованных спотов по фильтру».
    5. On submit: `preventDefault`, `ids = pickSession(...)`, `location.href = "trainer?s=" + ids.join(",") + "&i=0"`.
    6. History summary from `answerLog.stats()` (`const answerLog = createHistory()`) — «Отвечено: N · лучших с первой попытки: M».

    `DataError` → `#load-error`.
  - **References:** Q-4; AD-9.

- **File:** `web/library.html` [CREATE]
  - **Action:** Add the minimal library page.
  - **Where:** new file; same head as `index.html`.
  - **Details:** `<header class="topbar">` (brand → `./`); `<main class="page">` with 4 `<section aria-labelledby>` blocks, one per role (`<h2>` from `ROLE_LABEL`), and an `<div id="library-<role>">` container; `#load-error`; module script `js/library/main.js`.
  - **References:** `concept.md` §8 «Библиотека (минимально)»; R-4.

- **File:** `web/js/library/main.js` [CREATE]
  - **Action:** Render topics with their spots.
  - **Where:** new file.
  - **Details:** For each topic, sorted by `order`, render `<article class="topic" id="topic-<role>-<slug>">` containing `<h3>` title, `<p>` summary, layer chips (`LAYER_LABEL`), and `<ul>` of links `trainer?spot=<id>` with a difficulty marker. Without `?preview` the list shows spots with a status in `PUBLIC_STATUSES`; a `disputed` spot carries a «оспаривается» marker (`UI.disputedMark`). With `?preview` every status is listed with its status marker. Topics without spots show «Споты появятся позже».
  - **References:** `concept.md` §6, §8.

- **File:** `web/css/pages.css` [CREATE]
  - **Action:** Add layout styles for the select and library pages.
  - **Where:** new file.
  - **Details:**
    - `.page` — a max-width column with `var(--space-*)` rhythm.
    - `.select fieldset` — panels using `var(--surface)` / `var(--rule)`.
    - Role radios styled as chips with `:checked` and `:focus-visible` states (blue = selection, `tokens.css` semantics).
    - `.topic` cards with a left rule in amber for topics that have spots.

    Tokens only; `:focus-visible` outlines on every interactive control.
  - **References:** R-3; `rules/web/design-quality.md` (designed focus/active states); `web/css/trainer.css:6-28` (topbar/chip reuse).

- **File:** `web/trainer.html` [MODIFY]
  - **Action:** Wire navigation.
  - **Where:**
    - Brand link: line 22 at planning time, inside `.topbar__left`.
    - Analysis actions: lines 122–126 at planning time, as rewritten in Stage 4.
  - **Details:**
    - Brand `href="./"`.
    - After `#next`, add `<a class="btn btn--ghost" id="topic-link">В библиотеку темы</a>`.
  - **References:** `concept.md` §9.2; report §4.4 («Ссылки на стайлгайд из продуктового экрана»).

- **File:** `web/js/trainer/main.js` [MODIFY]
  - **Action:** Set the topic link and the session-finish link.
  - **Where:** the render step after `toViewModel` (Stage 4).
  - **Details:**
    - `#topic-link.href = "library#topic-" + view.heroRole + "-" + view.topic.slug`.
    - In session mode on the last spot: `#next` is shown with the text `UI.finish` and `href = "./"`.
  - **References:** AD-8.

- **File:** `web/js/trainer/session.js` [MODIFY]
  - **Action:** Return the finish target.
  - **Where:** `nextHref`.
  - **Details:** Add `export function isLastInSession(loc)`; `nextHref` itself is unchanged.
  - **References:** —

**Tests:**
- `tests/web/pick.test.js` [CREATE] — `filterSpots` by role/topics/difficulty/status/preview, including: a `disputed` entry is excluded without `includeDrafts` and included with it; `pickSession` with a seeded `random` stub is deterministic, never exceeds the available count, returns at least 1, and does not mutate its input; `parseFilters` rejects an unknown role and clamps count; `parseFilters(filtersToSearch(x))` deep-equals `x`.
- `tests/web/session.test.js` [MODIFY] — `isLastInSession`.

**Verification:**
- `npm test` passes.
- `npm run dev`:
  - `/` opens selection;
  - with `?preview=1`, choosing «Мирный» → «Попил 3-х» shows «доступно: 1»; «Начать» opens the trainer at «Спот 1 из 1»; after answering, «Завершить» returns to selection and the history summary reads «Отвечено: 1»;
  - without `preview`, the count is 0 and submit is disabled (the demo is `draft`);
  - temporarily set the demo spot to `disputed`: without `preview` it is not counted in selection, but `/library` lists it with «оспаривается» and `/trainer?spot=peaceful-popil-3-001` opens it with the disputed banner in the analysis; revert to `draft`;
  - `/library?preview=1` lists the demo spot under «Мирный → Попил 3-х», and «В библиотеку темы» from the analysis scrolls to it.
- Keyboard-only pass through the select form.
- Responsive pass (review §5, `rules/web/testing.md`): `/`, `/library` and `/trainer?spot=…` with the analysis open at 320, 768 and 1440 px wide — no horizontal overflow, controls reachable.
- `npm run test:e2e` still passes.

---

## Stage 6: Self-hosted Fonts, Security Headers and CI

**Covers:** M-7; review 2.2, 2.5, 4.4, 4.8
**Description:**
Removes the external font CDN from all pages and serves Inter and IBM Plex Mono from vendored files in `web/fonts/` (only the used weights, Latin + Cyrillic, `woff2`, `font-display: swap`), with documented provenance. Adds Cloudflare Pages `_headers` with a strict CSP, the security headers and non-overlapping cache rules. The local server sends the same headers, so CSP violations show up in development and in Playwright, not only on a Cloudflare preview. Excludes the developer-only `styleguide.html` from the production build: its inline `<style>` and `style=""` attributes would otherwise need `'unsafe-inline'`. Drafts builds keep it, and the dev server serves it without CSP. Adds the CI workflow and fixes the Cloudflare build command so tests gate every deploy.

**What, Where, and How:**

- **File:** `web/fonts/` [CREATE]
  - **Action:** Add vendored font files (review 4.8, Option A).
  - **Where:** new directory.
  - **Details:**
    - Inter variable (`wght` 400–700): `inter-latin-wght-normal.woff2`, `inter-cyrillic-wght-normal.woff2` (npm package `@fontsource-variable/inter`, the `files/` directory).
    - IBM Plex Mono static 400/500/600 × Latin/Cyrillic: `ibm-plex-mono-{latin|cyrillic}-{400|500|600}-normal.woff2` (npm package `@fontsource/ibm-plex-mono`, the `files/` directory).
    - OFL license texts: `OFL-Inter.txt`, `OFL-IBMPlexMono.txt` (from the same packages).
    - The files are taken from the published npm tarballs at a pinned version (e.g. via `https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@<version>/files/<file>`). This is not a project dependency: nothing is added to `package.json`, and the build never touches the network.
    - The download is an operator action, or a one-time agent action only with the user's explicit permission (R-17 forbids agents installing dependencies; fetching public static files is a separate, explicitly approved step). No project data is sent.
  - **References:** AD-10; R-6, R-12 (2 families); review 4.8.

- **File:** `web/fonts/SOURCE.md` [CREATE]
  - **Action:** Record the provenance of every font file.
  - **Where:** new file.
  - **Details:** One table row per file: file name, npm package, exact version, source URL, SHA-256 (`sha256sum`), license. Plus a short «Как обновить» paragraph: download the same file names from a newer version, update the rows, run `npm run test:e2e`.
  - **References:** review 4.8.

- **File:** `web/css/fonts.css` [CREATE]
  - **Action:** Add `@font-face` rules.
  - **Where:** new file.
  - **Details:**
    - One `@font-face` per file: `font-family: "Inter"` (`font-weight: 400 700`) / `"IBM Plex Mono"` (a fixed weight each), `font-style: normal`, `font-display: swap`, `src: url("../fonts/<file>") format("woff2")`.
    - Fontsource `unicode-range` — Latin: `U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD`; Cyrillic: `U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116`.

    Family names match `--font-body` / `--font-mono` in `web/css/tokens.css:49-50` (no token change).
  - **References:** `rules/web/performance.md` Font Loading.

- **File:** `web/trainer.html`, `web/index.html`, `web/library.html`, `web/styleguide.html` [MODIFY]
  - **Action:** Replace the Google Fonts tags.
  - **Where:**
    - `web/trainer.html:9-11` and `web/styleguide.html:9-11` (planning-time lines);
    - the matching three lines in `index.html` / `library.html` (Stage 5).
  - **Details:**
    - Delete the two `preconnect` links and the stylesheet link.
    - Insert `<link rel="preload" href="fonts/inter-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>` and `<link rel="stylesheet" href="css/fonts.css">` before `css/tokens.css`.
  - **References:** AD-10; report §4.2 (font links to remove).

- **File:** `web/_headers` [CREATE]
  - **Action:** Add the Cloudflare Pages header rules (copied to `dist/` by the existing `fs.cp`).
  - **Where:** new file.
  - **Details:**
    ```
    /*
      Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
      Strict-Transport-Security: max-age=31536000; includeSubDomains
      X-Content-Type-Options: nosniff
      X-Frame-Options: DENY
      Referrer-Policy: strict-origin-when-cross-origin
      Permissions-Policy: camera=(), microphone=(), geolocation=()
    /data/index.json
      Cache-Control: no-cache
    /data/topics.json
      Cache-Control: no-cache
    /data/spots/*
      Cache-Control: no-cache
    /data/analysis/*
      Cache-Control: public, max-age=31536000, immutable
    ```
    - Cloudflare Pages applies **every** matching rule and joins repeated header names with a comma. The `Cache-Control` rules therefore must not overlap: a `/data/*` rule would turn the analysis header into `no-cache, public, max-age=…, immutable` and disable the long cache (review 2.2). `/*` sets no `Cache-Control`, so it never collides.
    - No inline scripts exist (all are module files) and no inline `style` attributes remain in product pages: dynamic values use `style.setProperty`, which CSP does not block.
    - The dispute link opens github.com in a new tab, which `connect-src` does not affect.
  - **References:** AD-10; Q-6; R-6; report §7 Caching; review 2.2.

- **File:** `scripts/lib/headers.js` [CREATE]
  - **Action:** Add a minimal `_headers` parser with Cloudflare semantics (review 4.4).
  - **Where:** new file; pure, no I/O.
  - **Details:**
    - `export function parseHeaders(text)` → `[{ pattern, headers: [[name, value]] }]`. A non-indented line is a URL pattern; an indented `Name: value` line belongs to the last pattern; `#` lines and blank lines are skipped; an indented line before any pattern, or a line without `:`, throws with the line number.
    - `export function headersFor(rules, pathname)` → `Map<lower-case name, value>`: every rule whose pattern matches (`*` matches any run of characters, the rest is literal), values of a repeated name joined with `", "` — the same merge Cloudflare performs, so the test below sees exactly what production would send.
  - **References:** review 2.2, 4.4.

- **File:** `scripts/serve.mjs` [MODIFY]
  - **Action:** Send the production headers locally.
  - **Where:** server start-up and the response path (Stage 2).
  - **Details:** On start, read `dist/_headers` if it exists and `parseHeaders` it (a parse error stops the server with the message). For each 200 response, set every header from `headersFor(rules, pathname)`, except `Content-Security-Policy` for files listed in `DEV_ONLY_PAGES` (the styleguide keeps working in dev). `Strict-Transport-Security` over plain `http://127.0.0.1` is ignored by browsers, which is harmless.
  - **References:** review 4.4.

- **File:** `scripts/build.mjs` [MODIFY]
  - **Action:** Exclude dev-only pages from the production build.
  - **Where:** the `fs.cp(WEB_DIR, tmp, …)` step (Stage 2).
  - **Details:** Pass `filter: (src) => drafts || !DEV_ONLY_PAGES.includes(path.basename(src))` (`DEV_ONLY_PAGES` from `scripts/lib/paths.js`, Stage 2). The `--out` flag and its guard already exist since Stage 2.
  - **References:** AD-10 note (inline `<style>` in `styleguide.html:15-27`).

- **File:** `.github/workflows/ci.yml` [CREATE]
  - **Action:** Add the CI workflow (review 2.5, Option A). Writing the file is an agent task; it starts running only after the operator creates the GitHub repository.
  - **Where:** new file.
  - **Details:** Triggers: `pull_request` and `push` to the default branch. One job on `ubuntu-latest`: `actions/checkout@v4`; `actions/setup-node@v4` with `node-version: 22`, `cache: npm`; `npm ci`; `npm run check`; `npm run test:coverage`; `npx playwright install --with-deps chromium`; `npm run test:e2e`. On failure, upload `playwright-report/` with `actions/upload-artifact@v4`.
  - **References:** Q-5, Q-6; review 2.5.

**Tests:**
- `tests/build/headers.test.js` [CREATE] — `parseHeaders`: patterns, multiple headers, comments, error with line number on an orphan header line. `headersFor`: `/trainer` gets the CSP; on the real `web/_headers`, each of `/data/index.json`, `/data/topics.json`, `/data/spots/x.json`, `/data/analysis/x.0123456789ab.json` gets exactly one `Cache-Control` value with no comma-joined duplicate, and the analysis path gets `immutable` (guards against review 2.2 coming back); a synthetic overlapping pair proves the comma join.
- `tests/build/build-output.test.js` [CREATE] — Runs `node scripts/build.mjs --out=<tmp>` (via `child_process.execFileSync`, `<tmp>` = a fresh subdirectory of `fs.mkdtemp(os.tmpdir())`, removed in `after`), then asserts:
  - no `styleguide.html`; `_headers` exists; `index.html` exists; `fonts/*.woff2` present and each matches the SHA-256 listed in `web/fonts/SOURCE.md`;
  - no `fonts.googleapis.com` in any `*.html`;
  - no `style="` and no inline `<script>` without `src` in any `*.html`;
  - no `<out>.tmp` remains.
  - A second run with `--drafts --out=<tmp2>` includes `styleguide.html`.
  - `node scripts/build.mjs --out=.` exits non-zero and `package.json`, `content/` and `web/` still exist (review 2.1, end-to-end).
- `tests/e2e/csp.spec.js` [CREATE] — For `/`, `/library` and `/trainer?spot=peaceful-popil-3-001` (served by `serve.mjs` with the headers): collect `page.on("console")` messages and `page.on("pageerror")`; fail on any message containing `Content Security Policy`, and on any request outside `127.0.0.1` (`page.on("request")`). In the trainer, also answer once, so the analysis dialog (dynamic `--grade-color`) is covered.

**Verification:**
- `npm test`, `npm run test:e2e` pass.
- `npm run dev`, DevTools Network: no requests outside `127.0.0.1`; fonts load from `/fonts/`; Cyrillic text renders in Inter; response headers of `/trainer` contain the CSP; `/data/analysis/…` has `Cache-Control: public, max-age=31536000, immutable` only.
- `/styleguide.html` in dev renders with its inline styles (no CSP on dev-only pages).
- `.github/workflows/ci.yml`: its steps are exactly the commands listed in `CLAUDE.md` (Stage 7); YAML syntax is checked in the editor. The first real run happens on the first PR after the operator creates the repository.
- Operator (after git setup): Cloudflare Pages build command `npm test && npm run build`; preview deploy; `curl -I <preview-url>/trainer` shows the CSP and security headers; `curl -I <preview-url>/data/analysis/<file>` shows a single `immutable` `Cache-Control`; `curl -I <preview-url>/` returns the selection page (200, no redirect).

---

## Stage 7: Project Rules and Spot Authoring Guide

**Covers:** M-8
**Description:**
Records the architecture so future agents and the author follow it: `CLAUDE.md` with the stack, constraints and commands, and `docs/adding-a-spot.md` with the step-by-step process of adding a spot. These answer "где и как добавлять новый спот" from the request (report §0, §5). The stage is documentation only, and the system is unchanged.

**What, Where, and How:**

- **File:** `CLAUDE.md` [CREATE]
  - **Action:** Add project rules.
  - **Where:** project root.
  - **Details:** Sections:
    1. **Stack**:
       - static site;
       - vanilla JS on native ES modules;
       - no framework, bundler or TypeScript;
       - no backend/DB in MVP;
       - dev deps limited to `ajv` and `@playwright/test`;
       - adding any technology requires an explicit decision (R-1, AD-1, AD-2).
    2. **Layout**: `content/`, `scripts/`, `web/js/{spot,data,ui,trainer,select,library}`, `web/css/`, `web/fonts/` (vendored, provenance in `SOURCE.md`), `web/index.html` = selection page, `dist/` and `dist.tmp/` (generated, never edited), `tests/`, `.github/workflows/`. In-app links are extensionless.
    3. **Spot format**:
       - semantic facts only;
       - display is derived in `web/js/spot/normalize.js`;
       - `formatVersion`;
       - `version` is incremented on any answer change;
       - per-option author `grade` + optional `comment`; no automatic calculation (Q-10);
       - one spot = one hero role.
    4. **Data access**: screens use only `web/js/data/repository.js`; analysis is loaded only after the answer.
    5. **Rendering**: `createElement`/`textContent` via `web/js/ui/dom.js`; no `innerHTML`; no inline `style`/`<script>` in product pages (CSP).
    6. **Strings** only in `web/js/strings.js`; Russian only.
    7. **CSS** tokens only (`web/css/tokens.css`).
    8. **Commands**: `npm run check | build | build:drafts | serve | dev | test | test:coverage | test:e2e`. `dev` rebuilds on every save in `content/` or `web/`. `build --out` accepts only `dist/` or a temp directory. CI (`.github/workflows/ci.yml`) runs check, coverage and e2e; Cloudflare runs `npm test && npm run build`.
    9. **Testing policy** (Q-5).
    10. **Operator-only actions**: git, deploy, dependency installation, font downloads (unless explicitly allowed), `FEEDBACK_ISSUES_URL`.
    11. **Out of scope until a new analysis**: engine, calculator, accounts.
    12. **Statuses**: `draft → review → published → (disputed → review)`; the production build contains `PUBLIC_STATUSES` (`published`, `disputed`); `disputed` is playable by link with a banner but excluded from new sessions.
    13. **Spot id is immutable**: never rename an id or move a file to another topic; to move a spot, create a new spot and take the old one out of `PUBLIC_STATUSES` (review 4.7). History, links and dispute issues reference the id.
    14. **Headers**: `web/_headers` patterns that set `Cache-Control` must not overlap (Cloudflare joins repeated headers); `tests/build/headers.test.js` enforces it.
  - **References:** report §4.4 («Нет CLAUDE.md»), M-8, AD-1…AD-12, Q-1…Q-10.

- **File:** `docs/adding-a-spot.md` [CREATE]
  - **Action:** Add the authoring guide (Russian, for the human author).
  - **Where:** new file.
  - **Details:** Steps from report §5:
    1. Copy the nearest spot into `content/spots/<role>/<topic>/<role>-<topic>-NNN.json` with `status: "draft"`, `version: 1`; the editor suggests fields via `$schema`.
    2. Fill in the field reference: one table per block (`phase`, `seats`, `hero`, `hiddenKnowledge` per role, `publicLog` event types, `speechTags` + the tag list from `content/tags.json`, `question`, `options`/`action` types, `evaluation` grades with their meaning from `concept.md` §7.1, `explanation`, `trueRoles`).
    3. Run `npm run check` and fix the reported errors.
    4. Preview with `npm run dev` (keep it running; each save rebuilds, validation errors are printed in the terminal) → `/trainer?spot=<id>` or `/?preview=1`.
    5. Set `status: "review"` → pull request → CI and review.
    6. Set `status: "published"` → merge → Cloudflare runs `npm test && npm run build` → live.
    7. Changing an answer of a published spot → `version + 1`.
    7a. «Отметить спорным» issue received → set `status: "disputed"` (the spot stays reachable with a banner, leaves new sessions) → fix → `version + 1` → `review` → `published`.
    7b. The `id` never changes. Moving a spot to another topic = a new spot with a new id; the old one goes back to `draft` (review 4.7).
    8. How to add a topic (`content/topics.json`) or a tag (`content/tags.json`, expert review only, `concept.md` §5.2).
  - **References:** report §5 «Процесс добавления нового спота»; Q-2.

**Tests:**
- None (documentation). Commands mentioned in both files are executed once during verification.

**Verification:**
- Follow `docs/adding-a-spot.md` literally to create a throwaway spot `content/spots/peaceful/vote/peaceful-vote-001.json`: `npm run check` passes; with `npm run dev` running it appears in `/?preview=1` without restarting the server and plays in the trainer. Then delete the throwaway file and run `npm run check` again.
- Every command listed in `CLAUDE.md` runs successfully.

---

## Coverage Check

| Module change (report §5) | Stage(s) |
|---------------------------|----------|
| M-1 Content (spots, topics, ruleset, tags, schema) | Stage 1 |
| M-2 Check and build (validation, index, split with tag texts, `dist/` with public statuses only, atomic output, `--out` guard) | Stage 1, Stage 2, Stage 6 (dev-only exclusion) |
| M-3 Shared data modules (repository, normalizer, strings) | Stage 3 |
| M-4 Engine | — out of scope (Q-10) |
| M-5 Spot screen | Stage 4, Stage 5 (navigation) |
| M-6 New screens (selection, library; calculator out of scope per Q-10) | Stage 5 |
| M-7 Fonts and security headers (non-overlapping cache rules, dev parity) | Stage 6 |
| M-8 Project rules | Stage 7 |
| M-9 Tests (`node:test` ≥ 80% on logic + Playwright smoke and CSP check) and their automatic run (CI, Cloudflare build command) | Stages 1–6 |
| Implied by AD-2: local HTTP server (`scripts/serve.mjs`, `scripts/lib/static-path.js`, `npm run dev` with auto-rebuild) | Stage 2 |
| Implied by AD-1/Q-6: site root on Cloudflare Pages (`web/index.html` = selection) | Stage 5 |
| Implied by `concept.md` §11.2: `disputed` lifecycle (`PUBLIC_STATUSES`, banner, excluded from new sessions) | Stages 1, 2, 4, 5, 7 |
| Implied by AD-4: shared format constants `web/js/spot/format.js` + enum guard test; shared `web/js/spot/template.js` | Stages 1, 2 |
| Implied by AD-5 / `concept.md` §4.2: don-check badge `seat__role--sheriff` + legend item | Stage 4 |
| Implied by AD-9 / Q-4: `web/js/data/history.js` | Stage 3 |
| Implied by AD-10: exclude `styleguide.html` from production build | Stage 6 |
| Implied by AD-12: `web/js/ui/dom.js` extracted `el` helper | Stage 3 |
| Implied by Q-8: `FEEDBACK_ISSUES_URL` in `web/js/config.js` | Stage 3, Stage 4 |
| Implied by M-8 / report §5: `docs/adding-a-spot.md` | Stage 7 |
| Implied by report §5 (`dist/` not in git): `.gitignore` | Stages 1, 2, 4 |
| Implied by Q-5/Q-6: `.github/workflows/ci.yml` | Stage 6 |

---

## Risks

| # | Risk | Affected file / area | Severity | Mitigation |
|---|------|----------------------|----------|------------|
| 1 | The format may not express some topics (best move, agreement, check delivery), so all spots need rework after mass authoring | `content/schema/spot.schema.json`, `web/js/spot/normalize.js` | High | `formatVersion` in every spot and in `index.json`; the `free` action type and `question.type: "free"` cover theory questions without targets; `docs/adding-a-spot.md` advises one reference spot per question type before mass authoring (report §8 risk 1) |
| 2 | The system npm is the Debian 9.2.0 package, older than the npm bundled with Node 22; `npm ci` lockfile behaviour may differ from CI (`setup-node` ships a newer npm) | `package-lock.json`, Stage 1 onward | Low | `lockfileVersion: 3` is supported by both; CI uses `npm ci` against the committed lockfile; if the lockfile churns, the operator can switch the local npm via `corepack` |
| 3 | Answers are visible by fetching the analysis file directly | `dist/data/analysis/*` | Medium | Accepted by Q-9; the hashed file name is referenced only from the spot file and fetched only after answering (asserted in the Playwright smoke test) |
| 4 | Author grade is wrong; nothing recomputes it | `content/spots/**` | Medium | Integrity rule 9 (one evaluation per option, at least one `best`); `draft` disclaimer; review via PR; «Отметить спорным» link (Q-8) |
| 5 | The production build is empty while the only spot is `draft`; the deployed site shows "no spots" | `scripts/build.mjs`, `web/index.html` | Low | Explicit empty state in select («Нет опубликованных спотов по фильтру») and in the library; publishing is a content decision via `status` |
| 6 | Speech-row wording changes from the prototype after migration (merged tags of one speech) | `web/js/spot/protocol.js` | Low | Exact strings asserted in `tests/web/protocol.test.js`; manual visual comparison in Stage 4 Verification |
| 7 | CSP `style-src 'self'` breaks a page if someone adds an inline `style=""` | `web/*.html`, `web/_headers` | Medium | `tests/build/build-output.test.js` fails on any `style="` / inline `<script>` in `dist/*.html`; `serve.mjs` sends the real CSP and `tests/e2e/csp.spec.js` fails on CSP console errors; rule recorded in `CLAUDE.md` |
| 8 | FIIM ⚠ rule items are wrong in the ruleset | `content/rulesets/fiim.json` | Medium | `verified: false` plus `notes`; an operator content task to verify before publishing |
| 9 | Without a public repository, users cannot open issues from «Отметить спорным» | `web/js/config.js` | Low | The link is hidden while `FEEDBACK_ISSUES_URL` is empty; operator sets it after creating a public repo |
| 10 | A wrong `--out` value deletes a directory through the recursive `fs.rm` | `scripts/build.mjs`, `scripts/lib/paths.js` | High → Low | `resolveOutDir` whitelist (`dist/` or inside the temp dir), strict flag parsing, unit test + end-to-end test with `--out=.` |
| 11 | Legacy display relied on the `?role=` demo switch; old links stop working | `web/trainer.html` | Low | AD-5 removes it by design; an invalid/missing query shows `#load-error` instead of a blank page |
| 12 | Cloudflare joins headers of overlapping `_headers` rules; a future `/data/*` rule silently disables the analysis cache | `web/_headers` | Medium | Non-overlapping patterns; `tests/build/headers.test.js` checks every data path for a single `Cache-Control`; rule in `CLAUDE.md` |
| 13 | A page open across a deploy references a deleted hashed analysis file | `web/js/data/repository.js` | Low | 404 on the analysis → «Спот обновлён — перезагрузите страницу»; `index.json` and spot files are `no-cache` |
| 14 | New integrity rules (13–14) are stricter than real protocols of some topics (e.g. a removal by fouls at night, a raise-all vote) | `scripts/lib/integrity.js` | Medium | Several votes/eliminations per day are allowed by design; each rule has a stable code, so a false positive is fixed in one rule; the first reference spot per question type (Risk 1) exercises them before mass authoring |
| 15 | Dev/prod divergence in routing (extensionless URLs, root page) | `scripts/lib/static-path.js` | Low | `serve.mjs` mirrors Cloudflare «pretty URLs» and directory `index.html`; the operator checks `/` and `/trainer` on the first preview deploy (Stage 6 Verification) |
