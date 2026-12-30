# quizz — software-engineering interest + skill diagnostic

A dynamic, low-stakes diagnostic quiz for software-engineering students (undergraduate year 1 →
master's entry).

**Status (2026-12-31): working product built, 21/21 tests pass, local browser E2E verified.
Not yet deployed (no GitHub remote, no Vercel project, no Cloudflare credentials yet).**
Content is a **pilot bank of 48 LLM-drafted, not-yet-human-reviewed items** (`pilot_mode: true`,
every item `status: "draft"`, `reviewer: null`); the UI shows the pilot warning.

It answers two separate questions with two separate mechanisms:

1. **What do you like doing?** — a short self-report interest inventory over 8 software-engineering
   domains (adapted from the RIASEC / O*NET model).
2. **What can you do right now?** — a short adaptive multiple-choice diagnostic anchored to CS2023
   and SWEBOK v4, with an evidence count and a confidence label per domain.

The output is a two-axis profile (interest × demonstrated skill) plus concrete next steps:
a SACE roadmap link and one small first project.

## Fast-track implementation (decided 2026-12-31)

Earlier research (docs/research, docs/design, docs/plan/mvp-plan.md) assumed Google Forms/Sheets +
Apps Script. Because Google access from Iran is untested and the user asked for the fastest path,
the implementation uses:

| Piece | Choice | Why |
|---|---|---|
| Learner UI | Static single-page app in plain HTML/CSS/ES modules (`web/`), built into `dist/` with one Node script. **Zero npm dependencies.** | No framework/build tool to maintain; deployable to Vercel as-is; portable to GitHub Pages if Vercel is blocked in Iran. |
| Minimal backend | **Cloudflare Worker + D1** (`worker/`), same pure engine (`src/engine.js`) re-grades every submission server-side. | Free tier, no server to run. Optional at runtime: with no `apiBase` the app computes and shows the report locally and says server saving is off. |
| Content | JSON in `content/` (8 domains, 16 interest items, 48 skill items), validated by `scripts/check-content.mjs` in CI. | No Google Sheets dependency; versioned in git. |
| CI/CD | GitHub Actions: `ci.yml` (validate + tests + build), `deploy-web.yml` (Vercel; skips when secrets missing), `deploy-worker.yml` (D1 migrate + Worker deploy + `/health` smoke test; skips when secrets missing). | Works from day one without credentials; goes live when secrets are added. |

API surface of the Worker:

- `GET /health` → `{ ok, db, bank_version }`
- `POST /api/sessions` → validates intake/interest/familiarity, replays the deterministic item
  selection with `replayAnswers` (rejects tampered item order or wrong answer count), stores the
  session + every skill answer in D1, returns `{ report_code, report }`; idempotent per
  `sessionId` (repeat returns 200 `deduplicated: true`).
- `GET /api/reports/:code` → the stored report by its 8-character `report_code`.

Reports are anonymous by default; `contact` is optional and never required.

### Run locally

```bash
npm run check     # content validator + 21 tests (engine, content, Worker with a fake D1)
npm run build     # -> dist/ (config.js contains apiBase from QUIZ_API_BASE, empty by default)
npm run serve     # http://127.0.0.1:4173
```

With no `QUIZ_API_BASE`, the report is computed in the browser and the report page says server
saving is off. With `QUIZ_API_BASE=https://<worker-url>` the report is POSTed and the page shows
the report code.

### Deploy (needs credentials + explicit go-ahead)

1. **GitHub**: create repo `Shaiinarab/quizz` (or `sace-quiz`) and push `main`. CI runs
   automatically; both deploy workflows skip their deploy step with a notice when secrets are
   absent.
2. **Vercel** (static UI): create/import the project (root = repo root; `vercel.json` sets
   `buildCommand: npm run build`, `outputDirectory: dist`), then add repo secrets
   `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Optional repo variable `QUIZ_API_BASE`
   is baked into the build.
3. **Cloudflare Worker** (API): `npx wrangler@4 d1 create quizz-db` → copy the returned
   `database_id` into `worker/wrangler.jsonc` → `npx wrangler@4 d1 migrations apply quizz-db
   --remote --config worker/wrangler.jsonc` → add repo secrets `CLOUDFLARE_API_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID`; optional repo variable `QUIZ_API_URL` is smoke-tested after deploy.
   Set `ALLOWED_ORIGIN` in `worker/wrangler.jsonc` `vars` to the Vercel URL instead of `*`.
4. **Iran access check**: Vercel and `workers.dev` are not verified from the target network.
   `dist/` is portable — if Vercel is blocked, serve it from GitHub Pages (like `mathquiz`/`hub`)
   and point `QUIZ_API_BASE` at the Worker.

Full step list and effort: [`docs/plan/fast-plan.md`](docs/plan/fast-plan.md).

## The one-minute verdict on the earlier Google-stack research

| Your idea | What the evidence says | Decision |
|---|---|---|
| Google Forms as the quiz engine | Branching is section-level only, for Multiple choice and Dropdown. No per-question dynamic selection, no score-driven next item. Add-ons cannot change what respondents see. | **Not the adaptive engine.** Use Forms only for optional pre-registration, consent, feedback. |
| Google Sheets | 20,000,000 cells / 100 MB per file (doubled Sep 2026). Good for a human-edited item bank + answer log. Concurrent writes need `LockService`. | **Superseded for implementation** by repo JSON + D1; remains the reference alternative. |
| Google Apps Script | Can serve a custom web app (`doGet`/`doPost`, HtmlService) and JSON; 6 min per run, 90 min/day total trigger runtime on consumer accounts, 20,000 URL Fetch calls/day, 30 simultaneous executions per user. | **Superseded for implementation** by static site + Cloudflare Worker. |
| Embedded LLM | LLM-generated MCQs are useful drafts but flawed often enough to require human review (37% flawed in one CS/medicine study; 15–45% error rates reported in a 2026 review). Gemini API is **not available in Iran** and its terms restrict access to available regions. | **LLM at authoring time, human-reviewed. No runtime LLM in the MVP.** Optional runtime "coach" later, behind a flag, through SACE's own gateway. |
| A good dynamic quiz for interest + skill | Interest self-reports and ability tests measure different things and can disagree. Mixing them into one score hides useful information. | **Two axes, two methods, one report.** |

## Read in this order

| Doc | What it answers |
|---|---|
| [`docs/plan/fast-plan.md`](docs/plan/fast-plan.md) | The fast-track build plan, status, deploy steps, open items |
| [`docs/research/01-google-stack-limits.md`](docs/research/01-google-stack-limits.md) | Exact Forms / Sheets / Apps Script limits and what they rule out |
| [`docs/research/02-quiz-science-interest-and-skill.md`](docs/research/02-quiz-science-interest-and-skill.md) | How to measure interest and skill honestly with a small bank |
| [`docs/research/03-llm-options-and-risks.md`](docs/research/03-llm-options-and-risks.md) | Where an LLM helps, where it does not, and the Iran/Gemini constraint |
| [`docs/research/04-prior-art-and-lessons.md`](docs/research/04-prior-art-and-lessons.md) | Lessons from `mathquiz`, the SACE hub pathfinder, and the SE roadmap |
| [`docs/design/mechanism.md`](docs/design/mechanism.md) | The two-axis mechanism, session flow, scoring, report |
| [`docs/design/architecture.md`](docs/design/architecture.md) | Earlier MVP architecture (Sheets + Apps Script web app) — superseded by fast-plan |
| [`docs/design/data-model.md`](docs/design/data-model.md) | Sheet tabs, item schema, response schema, validation rules |
| [`docs/design/content-blueprint.md`](docs/design/content-blueprint.md) | Domain map vs CS2023 / SWEBOK v4, difficulty ladder, item-writing rules |
| [`docs/plan/mvp-plan.md`](docs/plan/mvp-plan.md) | Earlier phases, effort estimate, acceptance checks, risks |
| [`docs/decisions.md`](docs/decisions.md) | Decision log and open questions |

## Prior experience

`mathquiz` — [`../association/courses/mathquiz/`](../association/courses/mathquiz/) — is the
browser-only adaptive math practice quiz. This repo is **not** a copy of it: different goal
(diagnostic + interest), different data model (server-side item bank + response log), different
mechanism (two axes, blueprint coverage, review workflow). Only its honest-reporting wording and
its structural-validator idea are reused; see
[`docs/research/04-prior-art-and-lessons.md`](docs/research/04-prior-art-and-lessons.md).

## Repo layout

```
web/             SPA: index.html, styles.css, app.js
src/             shared pure engine (engine.js) + content loader (bank.js)
content/         config.json, domains.json, interest-items.json, items/<domain>.json
scripts/         check-content.mjs, build-web.mjs, serve.mjs
test/            engine, content, and Worker tests (node --test)
worker/          Cloudflare Worker (src/index.js), wrangler.jsonc, D1 migration
.github/workflows/  ci.yml, deploy-web.yml, deploy-worker.yml
docs/            research, design, plan, decisions
templates/       CSV headers (earlier Sheets plan)
vercel.json      static build config
```

## Honest caveats

- Items are LLM drafts, not human-reviewed; the content validator warns that many correct options
  are noticeably longer than distractors (a cue that can bias answers). Fix during item review
  before any real pilot claims.
- Interest axis, skill axis, band, and confidence labels are heuristic, not validated psychometrics.
- Vercel/Worker reachability from Iran, and the Worker's D1 path in production, are untested here.
