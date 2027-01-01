---
type: Guide
title: Deployment
description: GitHub Pages, Google Forms generator, and the optional Node API on altare.gg
tags: [sace-quiz, deployment, github-pages, google-forms, altare]
timestamp: 2027-01-01T00:00:00Z
---

# Deployment

## 1. GitHub Pages (frontend, no secrets)

- Repo: `https://github.com/Shaiinarab/sace-quiz` (public).
- Push to `main` → workflow `deploy-pages` runs `npm run check`, `npm run build`, uploads `dist/`,
  deploys with `actions/deploy-pages`.
- Pages source must be **GitHub Actions**. Enable once with:
  `gh api -X POST repos/Shaiinarab/sace-quiz/pages -f build_type=workflow`
- Live URL: `https://shaiinarab.github.io/sace-quiz/`
- Optional repo variable `QUIZ_API_BASE` is baked into `config.js` at build time.

## 2. Google Forms (optional, free)

1. Open <https://script.google.com> → new project → paste `google/forms-generator.gs`.
2. Run `createQuizzes()`. It creates 10 graded Forms (answer keys, 1 point, explanation
   feedback) and a Sheet with links.
3. Paste the logged JSON into `content/quizzes.json` under `google_forms` and commit.
4. The hub shows a Google Forms link per quiz. Forms are static (no adaptive selection).

## 3. Optional Node API (free compute, e.g. altare.gg app 4 GB RAM / 15 GB SSD / 125% vCPU)

```bash
PORT=8787 ALLOWED_ORIGIN=https://shaiinarab.github.io node server/server.mjs
```

- Store: `server/data/sessions.json` (created on first start; keep on persistent disk).
- Endpoints: `GET /health`, `POST /api/sessions`, `GET /api/reports/:code`.
- Then set GitHub repo variable `QUIZ_API_BASE=https://<public-api-url>` and re-run `deploy-pages`.
- Without it, the site works: report is local and shareable through the URL hash `#r=...`.

See [architecture.md](architecture.md) and [decisions.md](decisions.md).
