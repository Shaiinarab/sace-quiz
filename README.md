# sace-quiz — software-engineering interest + skill diagnostic and 10 topic quizzes

A dynamic, low-stakes diagnostic quiz for software-engineering students (undergraduate year 1 →
master's entry), plus **10 short topic quizzes** with instant feedback and explanations.

**Status (2027-01-01):** built, 23/23 tests pass, static build green, deployed from GitHub
Actions to GitHub Pages. No Vercel, no Cloudflare, no secrets needed. Content is a **pilot bank
of 48 LLM-drafted, not-yet-human-reviewed items** (`pilot_mode: true`, every item
`status: "draft"`, `reviewer: null`); the UI shows the pilot warning.

It answers two separate questions with two separate mechanisms:

1. **What do you like doing?** — a short self-report interest inventory over 8 software-engineering
   domains (adapted from the RIASEC / O*NET model).
2. **What can you do right now?** — a short adaptive multiple-choice diagnostic anchored to CS2023
   and SWEBOK v4, with an evidence count and a confidence label per domain.

The output is a two-axis profile (interest × demonstrated skill) plus concrete next steps:
a SACE roadmap link and one small first project.

## What is on the site

| Page | What it does |
|---|---|
| `index.html` (hub) | Lists the diagnostic, the 10 quizzes, your last scores, and optional Google Forms links |
| `diagnostic.html` | Intake → 16 interest items → familiarity → 12 adaptive skill items → report; shareable link |
| `quiz.html?q=<id>` | One fixed quiz: 1 question at a time, feedback + explanation, score, review, retry |

The 10 fixed quizzes are generated from the bank into `content/quizzes.json`:
8 domain quizzes (`core`, `design`, `algo`, `data_ai`, `systems`, `security`, `embedded`,
`research`) plus `starter` and `challenge` (68 questions total). Regenerate with `npm run quizzes`.

## Stack (decided 2027-01-01)

| Piece | Choice | Why |
|---|---|---|
| Frontend | Static SPA in plain HTML/CSS/ES modules (`web/` → `dist/`), **GitHub Pages** via GitHub Actions | Fully free, no Vercel, no Cloudflare, no secrets, no npm deps |
| Diagnostic engine | Shared pure `src/engine.js` run in the browser | Instant interaction, deterministic, works offline after load |
| Report saving | **No backend by default**: report encoded in the URL hash (`#r=...`) + `localStorage`; optional Node API (`server/server.mjs`) returns short report codes | Works with zero servers; free compute (e.g. altare.gg) can be added later |
| Content | JSON in `content/` validated by `scripts/check-content.mjs` in CI | Versioned in git, auditable, no Google dependency |
| Optional Google channel | `google/forms-generator.gs` creates 10 graded Google Forms + a link Sheet (free) | Forms cannot do adaptive selection, so they mirror the fixed quizzes only |
| CI/CD | GitHub Actions: `ci.yml` (validate + tests + build), `deploy-pages.yml` (build + Pages deploy) | Green from day one, no credentials |

### Optional Node API (for report codes / a pilot)

`server/server.mjs` is a zero-dependency Node ≥ 18 HTTP server with a JSON-file store
(`server/data/sessions.json`):

- `GET /health` → `{ ok, service, bank_version, db }`
- `POST /api/sessions` → validates, re-grades by replaying `src/engine.js`, stores the session,
  returns `{ report_code, report }`; idempotent by `sessionId`
- `GET /api/reports/:code` → stored report by its 8-char code

Run it on any Node host (for example the altare.gg app, 4 GB RAM):

```bash
PORT=8787 ALLOWED_ORIGIN=https://shaiinarab.github.io node server/server.mjs
```

Then set the GitHub repo variable `QUIZ_API_BASE=https://<public-api-url>` and re-run
`deploy-pages`. With no `QUIZ_API_BASE`, the report stays local and shareable by link.

### Run locally

```bash
npm run quizzes   # regenerate content/quizzes.json (only after editing items)
npm run check     # content validator + 23 tests (engine, content, Node API)
npm run build     # -> dist/
npm run serve     # http://127.0.0.1:4173
npm run serve:api # optional Node API on :8787
```

### Deploy

- **GitHub Pages**: push to `main`; the `deploy-pages` workflow builds and deploys `dist/`.
  Pages source must be "GitHub Actions" (one-time:
  `gh api -X POST repos/Shaiinarab/sace-quiz/pages -f build_type=workflow`).
  Live URL: `https://shaiinarab.github.io/sace-quiz/`
- **Google Forms (optional)**: see [`google/README.md`](google/README.md) — one Apps Script run
  creates the 10 graded forms and a Sheet of links; paste the JSON into `content/quizzes.json`.
- **Optional API**: see [`docs/plan/fast-plan.md`](docs/plan/fast-plan.md).

## Views on the earlier Google-stack research

| Idea | What the evidence says | Decision |
|---|---|---|
| Google Forms as the adaptive engine | Branching is section-level only; no score-driven next item | **Not the adaptive engine.** Used for the 10 fixed quizzes. |
| Google Sheets | 20M cells/100 MB; good for a human-edited bank/log | Repo JSON is the source; Forms responses live in Sheets. |
| Google Apps Script | Web app + quotas (6 min/run, 90 min/day triggers on consumer accounts) | Only for the Forms generator; the API is optional Node. |
| Embedded LLM | LLM MCQs need human review (flaw rates 15–45%) | LLM at authoring time only; no runtime LLM. |
| Two axes | Interest and ability measure different things | **Two axes, two methods, one report.** |

## Read in this order

| Doc | What it answers |
|---|---|
| [`docs/plan/fast-plan.md`](docs/plan/fast-plan.md) | Current status, deploy steps, next actions |
| [`docs/design/2027-01-01-github-free-design.md`](docs/design/2027-01-01-github-free-design.md) | Brainstorm: approaches compared, chosen stack |
| [`docs/bmad/brief.md`](docs/bmad/brief.md) | BMAD brief: problem, users, requirements, risks |
| [`docs/bmad/architecture.md`](docs/bmad/architecture.md) | BMAD architecture: components, flows, invariants |
| [`docs/okf/index.md`](docs/okf/index.md) | OKF knowledge bundle (validated) |
| [`docs/decisions.md`](docs/decisions.md) | Full decision log + open questions |
| [`docs/design/mechanism.md`](docs/design/mechanism.md) | Two-axis mechanism, scoring, report |
| [`docs/design/content-blueprint.md`](docs/design/content-blueprint.md) | Domain map vs CS2023 / SWEBOK v4, item rules |
| [`docs/research/`](docs/research/) | Evidence on Google limits, quiz science, LLM risks, prior art |

## Repo layout

```
web/             hub (index.html, hub.js), diagnostic (diagnostic.html, app.js),
                 topic quiz (quiz.html, quiz.js), styles.css
src/             shared pure engine (engine.js) + content loader (bank.js)
content/         config, domains, interest items, items/<domain>.json, quizzes.json
scripts/         check-content.mjs, build-quiz-specs.mjs, build-web.mjs, serve.mjs
test/            engine, content (incl. quiz drift), Node API tests (node --test)
server/          optional zero-dependency Node API (server.mjs) + data/
google/          Apps Script generator for 10 graded Google Forms + README
.github/workflows/  ci.yml, deploy-pages.yml
docs/            research, design, plan, bmad, okf, decisions
_archive/        superseded Cloudflare Worker + Vercel files (reference only)
templates/       CSV headers (earlier Sheets plan)
```

## Honest caveats

- Items are LLM drafts, not human-reviewed; the content validator warns that 28 correct options
  are noticeably longer than distractors (a cue that can bias answers). Fix during item review
  before any real pilot claims.
- Interest axis, skill axis, band, and confidence labels are heuristic, not validated psychometrics.
- GitHub Pages and Google Forms reachability from Iran are untested here.
- The Google Forms generator has not been run yet (needs a Google account).
