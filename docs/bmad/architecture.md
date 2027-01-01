# BMAD Architecture — SACE Quiz

Date: 2027-01-01. Status: current. Companion to [`brief.md`](brief.md) and
[`../okf/architecture.md`](../okf/architecture.md).

## System shape

```
student phone / laptop
        │  HTTPS (static files only)
        ▼
 GitHub Pages  ←  GitHub Actions (ci.yml, deploy-pages.yml)
   index.html (hub) ──► diagnostic.html + app.js ──► src/engine.js
        │                    │
        │                    ├─► localStorage + #r=<base64url report>  (no backend)
        │                    └─► optional POST /api/sessions ──► Node API (altare.gg)
        └─► quiz.html + quiz.js (10 fixed quizzes) ──► localStorage last score

 optional channels (fully free):
   google/forms-generator.gs ──► 10 graded Google Forms + link Sheet
   …links pasted into content/quizzes.json → shown on the hub
```

## Components

| Component | Tech | Responsibility |
|---|---|---|
| Hub | `web/index.html`, `web/hub.js` (ES module, no deps) | Lists diagnostic, 10 quizzes, Google Forms links, local last scores/report |
| Diagnostic | `web/diagnostic.html`, `web/app.js` | Intake → 16 interest items → familiarity → 12 adaptive skill items → report; share link + optional API submit |
| Topic quiz | `web/quiz.html`, `web/quiz.js` | One question at a time, instant feedback + explanation, score, review, retry |
| Engine | `src/engine.js` (pure, shared) | Interest scoring, deterministic selection (FNV-1a seeded by sessionId), staircase, bands/confidence, report, replay validation |
| Bank loader | `src/bank.js` | Loads `content/*.json` for Node side (browser reads `dist/content/bank.json`) |
| Content | `content/config.json`, `domains.json`, `interest-items.json`, `items/*.json`, `quizzes.json` | Editorial data; `quizzes.json` generated from the bank by `scripts/build-quiz-specs.mjs` |
| Optional API | `server/server.mjs` | Node HTTP server (zero deps): `/health`, `POST /api/sessions`, `GET /api/reports/:code`; JSON-file store; replay grading; idempotency; CORS |
| Google Forms | `google/forms-generator.gs` | Creates 10 quiz-mode Forms + a Sheet of links; fetches specs from raw GitHub |
| Docs | `docs/research`, `docs/design`, `docs/bmad`, `docs/okf`, `docs/decisions.md`, `docs/plan/` | Evidence, decisions, OKF bundle |
| CI/CD | `.github/workflows/ci.yml`, `deploy-pages.yml` | Validate + tests + build on every push; deploy `dist/` to Pages (no secrets) |

## Key invariants

1. **Two axes stay separate.** Interest means are never combined with skill bands.
2. **One engine, two sides.** If `QUIZ_API_BASE` is set, the server replays the deterministic
   item order and rejects tampered submissions (`invalid_item_sequence`) or wrong answer counts.
3. **API is optional.** Empty `QUIZ_API_BASE` → the app renders the report locally, encodes it
   into `#r=...`, saves the link in `localStorage`, and shows a copy button.
4. **Static-first.** Every learner feature works from `dist/` alone (GitHub Pages). No npm
   dependencies, no build framework.
5. **Pilot honesty.** `pilot_mode: true` shows a warning; items stay `status: "draft"` until a
   named human review is recorded.
6. **Never hard-delete.** Superseded stack lives in `_archive/cloudflare-vercel/`.

## Data flow (diagnostic with API)

1. Browser builds payload `{ sessionId, consent, consentAt, intake, interestAnswers,
   familiarity, answers[] }`.
2. `POST {apiBase}/api/sessions` → server validates input, replays engine selection, stores
   session + answers, returns `{ ok, report_code, report }` (idempotent per `sessionId`).
3. `GET {apiBase}/api/reports/<code>` returns the stored report.
4. If the request fails, the local report stays visible and the box offers a retry.

## Deployment

- **Frontend:** push to `main` → `deploy-pages.yml` runs `npm run check`, `npm run build`,
  uploads `dist/`, deploys via `actions/deploy-pages`. Pages source must be "GitHub Actions".
  Optional repo variable `QUIZ_API_BASE`.
- **Optional API:** on a Node host (e.g. altare.gg app): copy repo, `node server/server.mjs`,
  expose port, set `ALLOWED_ORIGIN=https://shaiinarab.github.io`, then set the GitHub variable
  `QUIZ_API_BASE=https://<api-host>` and re-run `deploy-pages`.
- **Google Forms:** run `createQuizzes()` in Apps Script once; paste `google_forms` JSON into
  `content/quizzes.json`; commit.
