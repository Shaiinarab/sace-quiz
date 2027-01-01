# AGENTS.md — sace-quiz repo

## What this repo is

A two-axis (interest + skill) diagnostic quiz and 10 fixed topic quizzes for software-engineering
students: static Persian RTL site (`web/`) on **GitHub Pages** + shared pure engine
(`src/engine.js`) + JSON content bank (`content/`) + optional zero-dependency Node API
(`server/`) + optional Google Forms generator (`google/`). Research/design docs live in `docs/`.

**Status:** working and deployed to GitHub Pages (23 tests pass, local browser E2E, live check).
Content is a pilot bank of LLM-drafted items (`status: "draft"`, `pilot_mode: true`).

## Rules

- **No invented facts, numbers, links, or quotes.** Factual claims in `docs/research/` cite a URL
  and access date, or are marked `OPEN:` with the evidence needed.
- **Do not claim validity we do not have.** Low-stakes self-discovery snapshot only. Never write
  "placement test", "validated diagnostic", or a precise ability score.
- **Interest ≠ skill.** Never merge them into one score.
- **LLM output is a draft, never an answer key.** Reviewed/published items need `reviewer` and
  `reviewed_at`; the validator enforces it. Draft items are servable only while `pilot_mode`.
- **No secrets in this repo.** Tokens go in env vars or GitHub repo secrets.
- **Learner-facing text is Persian + RTL.** Maintainer docs are English. Code and non-Arabic
  choices get `dir="ltr"`.
- **Never hard-delete.** Removed files go to `_archive/` with a note in `_archive/README.md`.
  The old Cloudflare/Vercel stack is archived in `_archive/cloudflare-vercel/`.
- **Server grades, never trusts the client.** Any API change keeps `replayAnswers` validation and
  idempotency by `sessionId`.
- **Zero npm dependencies by design.** Node scripts + `node --test`. No framework, no bundler.
- **Don't change scoring constants or deterministic selection** (`src/engine.js`) without tests
  and a mechanism-doc update.
- **`content/quizzes.json` is generated.** Run `npm run quizzes` after editing items; a test
  fails on drift. Preserve `google_forms` when editing by hand.

## Layout

| Path | Content |
|---|---|
| `src/engine.js` | Pure scoring, adaptive selection, report build, replay validation (shared by web + server) |
| `src/bank.js` | Loads `content/` JSON for Node |
| `web/` | hub (`index.html`, `hub.js`), diagnostic (`diagnostic.html`, `app.js`), topic quiz (`quiz.html`, `quiz.js`), `styles.css` |
| `content/` | `config.json`, `domains.json`, `interest-items.json`, `items/<domain>.json`, generated `quizzes.json` |
| `server/` | optional Node API `server.mjs` + `data/` (gitignored) |
| `google/` | Apps Script Forms generator (`forms-generator.gs`) + README |
| `scripts/` | `check-content.mjs`, `build-quiz-specs.mjs`, `build-web.mjs`, `serve.mjs` |
| `test/` | `engine.test.mjs`, `content.test.mjs`, `server.test.mjs` |
| `.github/workflows/` | `ci.yml`, `deploy-pages.yml` |
| `docs/` | research, design, plan, `bmad/`, `okf/`, decisions |

## Check

```bash
npm run check   # content validator + 23 tests
npm run build   # dist/ (apiBase from QUIZ_API_BASE, default empty = local reports + share link)
npm run serve   # http://127.0.0.1:4173
```

For UI changes, build and exercise the hub, a quiz, and the diagnostic in a real browser
(`NO_PROXY=127.0.0.1,localhost`). Prefer a real browser run to prove a UI claim.

## Deploy (ask before pushing/deploying)

- **GitHub Pages:** push `main` → `deploy-pages.yml`. One-time Pages setting:
  `gh api -X POST repos/Shaiinarab/sace-quiz/pages -f build_type=workflow`.
- **Google Forms:** run `google/forms-generator.gs` once; paste `google_forms` JSON into
  `content/quizzes.json`.
- **Optional API:** `node server/server.mjs` on a Node host (e.g. altare.gg), set repo variable
  `QUIZ_API_BASE`.
- Full steps: `docs/plan/fast-plan.md`.

## Boundaries

- Do not touch sibling repos from this repo's tasks unless the task says so.
- No student PII, no real participant data in git.
- Iran reachability of GitHub Pages / Google Forms is untested from the target network.
