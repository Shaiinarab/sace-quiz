# Plan — GitHub-only SACE Quiz (fast path)

Date: 2027-01-01. Supersedes the Vercel + Cloudflare Worker path of 2026-12-31 (that version is
in git history and `_archive/cloudflare-vercel/`). Mechanism (`docs/design/mechanism.md`) and
content blueprint (`docs/design/content-blueprint.md`) still apply.

## 0. Shape

```
student phone ──► GitHub Pages (dist/ from GitHub Actions)
                    ├─ index.html (hub): diagnostic + 10 topic quizzes + Google Forms links
                    ├─ diagnostic.html: two-axis flow, report in URL hash #r=... + localStorage
                    ├─ quiz.html?q=<id>: fixed quiz, instant feedback, score, review
                    └─ optional POST /api/sessions ──► Node API (altare.gg) ──► sessions.json
                                                                   │
optional: google/forms-generator.gs ──► 10 graded Google Forms + link Sheet
```

- **No Vercel, no Cloudflare, no secrets** for the default deploy.
- **One engine, two sides.** `src/engine.js` is pure and shared; the optional API replays item
  selection and rejects tampered submissions.
- **Content in git.** `content/quizzes.json` is generated from `content/items/*.json`.
- **Google Forms** only mirror the 10 fixed quizzes (Forms cannot do adaptive selection).

## 1. What exists now (verified 2027-01-01)

| Area | State | Evidence |
|---|---|---|
| Engine + report | Done | `src/engine.js`; 11 engine tests pass |
| Content bank | 8 domains, 16 interest items, 48 skill items, all draft/pilot | `content/`; content check OK (28 cueing warnings), 4 content tests pass |
| 10 fixed quizzes | 8 domain + starter + challenge, 68 questions | `content/quizzes.json`; drift test passes |
| Hub + topic quiz UI | Done | `web/index.html`, `hub.js`, `quiz.html`, `quiz.js`; browser E2E run |
| Diagnostic + share link | Done | local report, `#r=...` share, copy button, optional API submit; browser E2E run |
| Optional Node API | `/health`, `POST /api/sessions`, `GET /api/reports/:code`; replay, idempotency, validation | 8 server tests pass |
| Google Forms generator | Written (not run; needs a Google account) | `google/forms-generator.gs`, `google/README.md` |
| CI/CD | `ci.yml`, `deploy-pages.yml` (no secrets) | push to main → Pages live |
| Docs | brainstorm design, BMAD brief + architecture, OKF bundle | `docs/design/`, `docs/bmad/`, `docs/okf/`; OKF validator |
| Deploy | GitHub Pages deployed from `main` | Actions run + live URL check |

Checks: `npm run check` (23/23), `npm run build`, browser E2E on local build, live URL check.

## 2. Steps to go live (in order)

1. **GitHub repo + Pages** (done by agent after user said "create sace-quiz"):
   `gh repo create Shaiinarab/sace-quiz --public --source . --push`; enable Pages with
   `gh api -X POST repos/Shaiinarab/sace-quiz/pages -f build_type=workflow`; confirm
   `deploy-pages` run is green; live URL `https://shaiinarab.github.io/sace-quiz/`.
2. **Iran reachability** (user): open the live URL on campus + mobile data; record the result.
3. **Google Forms** (user, 5 min): run `google/forms-generator.gs` → paste `google_forms` JSON
   into `content/quizzes.json` → commit. Hub shows form links.
4. **Optional altare.gg API** (user + agent): deploy `server/server.mjs` on the app (port, public
   HTTPS URL, persistent disk for `server/data/`), set `ALLOWED_ORIGIN` and GitHub variable
   `QUIZ_API_BASE`, re-run `deploy-pages`.
5. **Content review pass** (real bottleneck): 48 draft items need a named human reviewer; 28 are
   flagged for correct-option length cueing. Fix wording, set `status: "reviewed"`, `reviewer`,
   `reviewed_at`; then set `pilot_mode: false` and drop the warning.
6. **Pilot** with 10–20 students, then re-check bands/confidence and item stats.

## 3. Risks / not verified

| Risk | Status | Mitigation |
|---|---|---|
| GitHub Pages or Google Forms blocked from Iran | untested | `dist/` is portable; mirror anywhere; test from campus |
| Google Forms generator not run | written only | run once in Apps Script; static quizzes work without it |
| altare.gg runtime/port/HTTPS unknown | not tried | API optional; ask platform or use any Node host |
| Draft item quality (28 cueing warnings) | known | human review before `pilot_mode: false` |
| Long share link (~4–6 KB) | by design | optional API gives 8-char codes |
| No rate limiting on optional API | pilot-only | put behind platform proxy; stores public reports only |

## 4. Done checklist

- [x] Engine, content, 10 quizzes, hub, diagnostic, topic quiz, tests, build
- [x] Optional Node API + tests; archived Worker/Vercel
- [x] CI + Pages workflow (no secrets)
- [x] Brainstorm design, BMAD brief + architecture, OKF bundle validated
- [x] GitHub repo created, pushed, Pages enabled, live URL checked
- [ ] Iran reachability recorded
- [ ] Google Forms links generated and pasted
- [ ] altare.gg API deployed (optional)
- [ ] 48 items human-reviewed; `pilot_mode: false`
