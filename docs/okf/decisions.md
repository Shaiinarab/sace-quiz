---
type: DecisionLog
title: Decisions D-020..D-025
description: Decisions that moved the quiz to a GitHub-only stack
tags: [sace-quiz, decisions]
timestamp: 2027-01-01T00:00:00Z
---

# Decisions (2027-01-01)

| id | Decision | Status |
|---|---|---|
| D-020 | Frontend = GitHub Pages deployed by GitHub Actions (`deploy-pages.yml`); no Vercel, no Cloudflare. Old files archived in `_archive/cloudflare-vercel/`. | accepted |
| D-021 | Hub lists the diagnostic + **10 fixed quizzes** (8 domain + starter + challenge) generated from the bank into `content/quizzes.json`; `npm run quizzes` regenerates, tests fail on drift. | accepted |
| D-022 | No-backend report sharing: report JSON → base64url in URL hash `#r=...`; last report link in `localStorage`; share button copies the link. | accepted |
| D-023 | Optional backend = zero-dependency Node HTTP server (`server/server.mjs`) with JSON-file store; same API contract and replay validation as the archived Worker; deployable on altare.gg or any Node host via `QUIZ_API_BASE`. | accepted |
| D-024 | Google Forms + Sheets used for the 10 fixed quizzes only (Forms cannot do adaptive selection); generator script `google/forms-generator.gs`. Google reachability from Iran remains untested. | accepted |
| D-025 | Repo renamed `sace-quiz`, public GitHub repo `Shaiinarab/sace-quiz`, pushed by `gh repo create` after explicit user instruction. | accepted |

Superseded: D-014 (Vercel hosting), D-015 (Cloudflare Worker + D1 backend), D-017 (deploy-web /
deploy-worker workflows).

Open: Q-013 (altare.gg runtime/port/public URL), Q-014 (who runs the Google Apps Script),
Q-012 (item review). See [deployment.md](deployment.md) and [quizzes.md](quizzes.md).
