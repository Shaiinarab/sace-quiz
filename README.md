# quizz — software-engineering interest + skill diagnostic

Research and design repo for a dynamic, low-stakes diagnostic quiz for software-engineering
students (undergraduate year 1 → master's entry).

**Status (2026-12-31): research + documentation only. No product code yet, no remote.**

It answers two separate questions with two separate mechanisms:

1. **What do you like doing?** — a short self-report interest inventory over 8 software-engineering
   domains (adapted from the RIASEC / O*NET model).
2. **What can you do right now?** — a short adaptive multiple-choice diagnostic anchored to CS2023
   and SWEBOK v4, with an evidence count and a confidence label per domain.

The output is a two-axis profile (interest × demonstrated skill) plus concrete next steps:
a SACE roadmap stage and one small first project.

## The one-minute verdict on the stack

| Your idea | What the evidence says | Decision |
|---|---|---|
| Google Forms as the quiz engine | Branching is section-level only, for Multiple choice and Dropdown. No per-question dynamic selection, no score-driven next item. Add-ons cannot change what respondents see. | **Not the adaptive engine.** Use Forms only for optional pre-registration, consent, feedback. |
| Google Sheets | 20,000,000 cells / 100 MB per file (doubled Sep 2026). Good for a human-edited item bank + answer log. Concurrent writes need `LockService`. | **Yes — the database and the authoring surface.** |
| Google Apps Script | Can serve a custom web app (`doGet`/`doPost`, HtmlService) and JSON; 6 min per run, 90 min/day total trigger runtime on consumer accounts, 20,000 URL Fetch calls/day, 30 simultaneous executions per user. | **Yes — the dynamic engine + glue.** |
| Embedded LLM | LLM-generated MCQs are useful drafts but flawed often enough to require human review (37% flawed in one CS/medicine study; 15–45% error rates reported in a 2026 review). Gemini API is **not available in Iran** and its terms restrict access to available regions. | **LLM at authoring time, human-reviewed. No runtime LLM in the MVP.** Optional runtime "coach" later, behind a flag, through SACE's own gateway. |
| A good dynamic quiz for interest + skill | Interest self-reports and ability tests measure different things and can disagree. Mixing them into one score hides useful information. | **Two axes, two methods, one report.** |

## Read in this order

| Doc | What it answers |
|---|---|
| [`docs/research/01-google-stack-limits.md`](docs/research/01-google-stack-limits.md) | Exact Forms / Sheets / Apps Script limits and what they rule out |
| [`docs/research/02-quiz-science-interest-and-skill.md`](docs/research/02-quiz-science-interest-and-skill.md) | How to measure interest and skill honestly with a small bank |
| [`docs/research/03-llm-options-and-risks.md`](docs/research/03-llm-options-and-risks.md) | Where an LLM helps, where it does not, and the Iran/Gemini constraint |
| [`docs/research/04-prior-art-and-lessons.md`](docs/research/04-prior-art-and-lessons.md) | Lessons from `mathquiz`, the SACE hub pathfinder, and the SE roadmap |
| [`docs/design/mechanism.md`](docs/design/mechanism.md) | The two-axis mechanism, session flow, scoring, report |
| [`docs/design/architecture.md`](docs/design/architecture.md) | MVP architecture (Sheets + Apps Script web app), quotas, alternatives |
| [`docs/design/data-model.md`](docs/design/data-model.md) | Sheet tabs, item schema, response schema, validation rules |
| [`docs/design/content-blueprint.md`](docs/design/content-blueprint.md) | Domain map vs CS2023 / SWEBOK v4, difficulty ladder, item-writing rules |
| [`docs/plan/mvp-plan.md`](docs/plan/mvp-plan.md) | Phases, effort estimate, acceptance checks, risks |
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
docs/research/   evidence with URLs + access dates (2026-12-31)
docs/design/     mechanism, architecture, data model, content blueprint
docs/plan/       MVP phases, effort, risks
docs/decisions.md
templates/       CSV headers to create the Google Sheet tabs
```

## Next step

Decide the open questions in [`docs/decisions.md`](docs/decisions.md), then build Phase 1
(vertical slice) from [`docs/plan/mvp-plan.md`](docs/plan/mvp-plan.md). The first thing to test
before any code: open a Google Form, a Sheet, and an Apps Script web app from the target network
in Iran and confirm they load (marked OPEN in the research).
