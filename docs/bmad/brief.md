# BMAD Brief — SACE Quiz

Date: 2027-01-01. Version 0.2. Status: implementation shipped, pilot.

## Problem

Software-engineering students at Zand / SACE need a quick, honest picture of two different
things: what they **like** doing, and what they **can do now**. Existing quizzes either mix the
two into one score, claim more precision than they have, or need accounts and paid services.

## Who it is for

- Undergraduate year 1–4 and master's entry students in computer/software engineering (Iran,
  Persian/RTL on a phone).
- SACE mentors and workshop leads who want to point a student at the right roadmap and a first
  project.

## Goals

1. One public, free URL with no login and no running server: a hub with the two-axis diagnostic
   plus 10 short topic quizzes.
2. Diagnostic report shows interest and skill on separate axes with concrete next steps
   (roadmap link + one starter project), and flags that it is a low-stakes snapshot.
3. Topic quizzes give instant per-question feedback and explanations, and remember the last
   score in the browser.
4. Reports are shareable without a backend (link in the URL hash); an optional Node API can add
   short report codes for a pilot.
5. Everything is maintainable from git: JSON content, zero npm deps, GitHub Actions checks and
   Pages deploy.
6. Optional free Google Forms copies of the 10 topic quizzes with a Sheet of links.

## Non-goals

- No placement test, certificate, or validated psychometric score.
- No runtime LLM in the learner flow.
- No accounts, no personal data required; no name or email mandatory.
- No adaptive selection inside Google Forms (Forms cannot do it).
- No Vercel or Cloudflare dependency.

## Requirements (shipped)

| ID | Requirement | Where |
|---|---|---|
| R1 | Two-axis diagnostic: 16 interest items, 12 adaptive skill items over 3 domains | `web/diagnostic.html`, `web/app.js`, `src/engine.js` |
| R2 | Report: 8 interest bars, 3 skill cards (band + confidence), cross-tab, 3 next steps, caveats, pilot warning | `src/engine.js` `buildReport` |
| R3 | 10 fixed topic quizzes from the bank: 8 domains + starter + challenge (68 questions) | `content/quizzes.json`, `web/quiz.html`, `web/quiz.js` |
| R4 | Hub lists the diagnostic, 10 quizzes, local last scores, optional Google Forms links | `web/index.html`, `web/hub.js` |
| R5 | No-backend report sharing: report in URL hash + `localStorage` last-report link | `web/app.js` |
| R6 | Optional API: `GET /health`, `POST /api/sessions`, `GET /api/reports/:code`, replay grading, idempotency, JSON-file store | `server/server.mjs` |
| R7 | GitHub Actions: `ci.yml` (check) and `deploy-pages.yml` (build + Pages deploy); zero secrets | `.github/workflows/` |
| R8 | Google Forms generator: 10 graded forms + link Sheet in one Apps Script run | `google/forms-generator.gs`, `google/README.md` |
| R9 | OKF knowledge bundle + BMAD brief/architecture + design doc | `docs/okf/`, `docs/bmad/`, `docs/design/` |
| R10 | Content validator + tests (23 tests) with drift check for quiz specs | `scripts/`, `test/` |

## Success signals

- A student completes the diagnostic on a phone in about 15 minutes and understands the report.
- A student completes a topic quiz and reads the explanation for each wrong answer.
- `main` push → Pages live in under 5 minutes with green checks.
- No server cost; no secret needed to deploy.

## Constraints

- Content is a pilot: 48 skill items are LLM-drafted and not human-reviewed (`pilot_mode: true`).
- Persian/RTL learner text; code LTR; docs English.
- Zero npm dependencies; Node 24 CI; Node ≥ 18 for the optional server.

## Risks

| Risk | Mitigation |
|---|---|
| `github.io` / `google.com` reachability from Iran unverified | Podcast/hub can be mirrored; `dist/` is static and can be moved anywhere; test from the campus network |
| Draft item quality (28 length-cueing warnings) | Human review pass before claiming validity; `pilot_mode` warning stays visible |
| URL-hash report link is long (~4–6 KB) | Works in copy/paste; optional Node API gives short codes |
| Optional Node server has no TLS/rate limiting | Put it behind the platform's HTTPS; pilot-only, public reports by random code |
| Google Apps Script not run yet | Script is ready; static quizzes and Forms note work without it |

## Open questions

- Q-013: altare.gg app runtime (Node? port mapping? public URL? HTTPS?).
- Q-014: who runs the Google Apps Script once, and which Google account owns the forms/sheet?
- Q-004/Q-012: reviewers for the 48 pilot items.
