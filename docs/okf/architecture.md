---
type: Architecture
title: SACE Quiz Architecture
description: Components, invariants, and data flows of the GitHub-only quiz stack
tags: [sace-quiz, architecture, github-pages]
timestamp: 2027-01-01T00:00:00Z
---

# Architecture

The product is a **static site on GitHub Pages** with an optional tiny Node API.

- **Hub** (`web/index.html`, `web/hub.js`): lists the diagnostic, 10 topic quizzes, local last
  scores, and optional Google Forms links (from `content/quizzes.json.google_forms`).
- **Diagnostic** (`web/diagnostic.html`, `web/app.js`): intake → 16 interest items → familiarity
  → 12 adaptive skill items → report. Works with no backend: the report is put in the URL hash
  (`#r=<base64url>`) and the last report link in `localStorage`. If `QUIZ_API_BASE` is set, the
  payload is POSTed to `/api/sessions` and gets an 8-character report code.
- **Topic quizzes** (`web/quiz.html`, `web/quiz.js`): one question at a time, immediate feedback
  and explanation, final score and review, retry. Score saved per quiz in `localStorage`.
- **Shared engine** (`src/engine.js`): pure functions for interest scoring, adaptive staircase
  selection seeded by `sessionId` (FNV-1a), bands/confidence, report build, and replay validation.
- **Optional API** (`server/server.mjs`): zero-dependency Node HTTP server with a JSON-file store.
  Endpoints: `GET /health`, `POST /api/sessions`, `GET /api/reports/:code`. Re-grades by replay,
  rejects tampered item order, idempotent by `sessionId`.
- **Content** (`content/`): JSON bank (8 domains × 6 skill items + 16 interest items) and
  generated `quizzes.json` (10 quizzes, 68 questions).

Invariants: interest and skill never merge; server/engine replay is the grading source; API is
optional at runtime; no npm dependencies; pilot warning stays on until human review.

See [quizzes.md](quizzes.md), [deployment.md](deployment.md), and [decisions.md](decisions.md).
