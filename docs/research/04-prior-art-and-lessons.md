# Research 04 — Prior art and lessons

**Access date: 2026-12-31.**

## 1. `mathquiz` (this association's prior adaptive quiz)

Path: [`../../../association/courses/mathquiz/`](../../../association/courses/mathquiz/)
(live: https://shaiinarab.github.io/sace-course-math-quiz/).

What it is:

- A **browser-only** practice quiz: static `index.html` + `data.js`; no server, no storage.
- Two domains (math 15 items, CS 8 items), difficulty 1–5, **staircase** selection: first pass
  prefers near-middle difficulty across unprobed branches; later items go to under-covered
  branches; correct raises the target one step, wrong lowers one step, **skip changes nothing**;
  session capped at 10 items.
- Structural validator (`npm run check`): unique IDs, valid topic-tree parent, difficulty range,
  answer index, distinct choices — **it does not verify correctness or pedagogy**.
- README is explicit: *"practice tool, not a validated diagnostic, placement test or psychometric
  CAT"*; a percentage from a few questions only describes this session.
- Known limitations it records: no calibration, no dataset, no persistent profile, no
  accessibility/RTL audit yet, focus terms only bias the first sampling phase.

Lessons to carry over:

1. **Write the honest-limitations paragraph before writing the report.** It prevents the report
   copy from drifting into placement-test claims.
2. **A structural check is not a correctness check.** Keep both: automated structure validation,
   plus human subject review (recorded per item).
3. **Skipped items are excluded and flagged**, never scored wrong.
4. **Staircase is simple and explainable** — keep it for MVP, but log every answer so difficulty
   can be estimated later instead of guessed forever.
5. **Small, uncalibrated banks produce noisy per-topic results.** With 1–2 items per domain, show
   a band and a confidence label, not a percentage.
6. **A validator that checks structure is cheap**; this repo's `templates/` and future
   `scripts/check-items` should copy the idea, not the code (different item shape).
7. **`wants/` protocol works** for open research tasks (cite primary sources, `OPEN:` for
   unverifiable facts). This repo uses `docs/decisions.md` for the same purpose in a lighter form.
8. **AI policy:** AI as tutor/critic, not answer machine; AI-drafted questions are not approved
   questions. Reaffirmed by the LLM evidence in 02 §5.

What is different here (do not copy mathquiz):

| mathquiz | quizz (this repo) |
|---|---|
| practice maths, one domain chosen by the user | diagnostic across 8 SE domains, interest + skill |
| static browser page, no persistence | Sheets item bank + Apps Script web app + per-answer log |
| hand-authored bank, no blueprint | blueprint against CS2023/SWEBOK, review workflow |
| no LLM | LLM-assisted authoring with human review; optional runtime coach later |
| session result only | two-axis report with next-step roadmap link |

## 2. SACE hub pathfinder (`sace-hub`)

Path: [`../../../association/hub/sace-hub/internal/site/quiz.go`](../../../association/hub/sace-hub/internal/site/quiz.go).

- An 8-question static pathfinder in the hub: 2 self-rated level questions and 6 interest
  questions; answers map to category pools (`ai`, `sys`, `data`, `sec`, `fin`, `web`, `res`,
  `sci`) and then to roadmap slugs.
- Runs client-side; nothing is stored; no timing, no adaptation.

Lessons:

- **Interest → roadmap mapping works with simple scoring.** A pool per interest area and a
  "recommended paths" list is enough for a useful first answer.
- **But it is all self-report.** The two "level" questions ask the learner to rate themselves;
  they do not measure skill. Our skill axis must use items with verifiable keys, or the second
  axis is fake.
- Reuse the **idea** of mapping domains to SACE roadmaps; do not reuse its questions verbatim
  without review (ours are new items in the Sheet).

## 3. SACE software-engineering roadmap

Path: [`../../../association/roadmaps/software-engineering/`](../../../association/roadmaps/software-engineering/).

- 8-stage workshop from terminal setup to delivery; `track.json` has a small quiz per stage
  (`{q, opts, a, concept}`) — 8 concept items.
- These are **seed items** for the skill bank (concepts: e.g. Git, HTTP, testing, deployment…),
  but they are stage-inline checks, not calibrated by difficulty and not reviewed as a bank.
  Tag them, review them, and write new items around them.

## 4. External prior art already covered

- **O*NET Interest Profiler** for interest (02 §2).
- **CS concept inventories** (SCS1, BDSI, DLCI, DPCI, PIKA) for item style and misconception
  grounding (02 §3).

## 5. What not to copy

- **Google Forms + branching hacks** advertised as "adaptive quizzes": they are section routing;
  they cannot select by score or compute a report (01 §1).
- **Self-report level questions as a skill score** (hub pathfinder).
- **AI-generated item banks published without review** (02 §5).
