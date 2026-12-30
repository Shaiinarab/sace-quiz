# Plan — MVP and pilot

**Status:** proposed. Effort figures are person-days (pd), rough, for one developer + one content
reviewer. No product code exists yet.

## 1. Scope of the MVP

In scope:

- One Google Sheet `quizz-master` built from `templates/` and validated by a script.
- One Apps Script web app: intake → 16 interest items → 12 adaptive skill items → report.
- Persian RTL mobile-first UI; Vazirmatn font (or system fallback).
- 8 domains × ≥ 6 reviewed skill items (minimum ~48; target 60–80) + 16 interest items.
- Sheets persistence (Sessions, Answers, Reports) with locking and idempotent submit.
- Honest report with bands, item counts, confidence labels, 2×2 cross-tab, next steps.
- Structural validator + a small local test for the engine's pure functions.

Out of scope for MVP: runtime LLM, accounts/login, email sending, admin dashboard beyond the
Sheet, English UI, IRT/Elo, short-answer items, file uploads, Forms-based adaptive logic.

## 2. Phases

### Phase 0 — Decisions + smoke test (0.5–1 pd)

- Answer the open decisions in `../decisions.md` (cohort, owner account, language, consent text,
  reviewer, retention).
- **Smoke test from the target network in Iran** (the OPEN item from research 01): open a test
  Form, a Sheet, and a hello-world Apps Script web app (`ANYONE_ANONYMOUS`) from the campus
  network and a phone on mobile data. Record the result in `docs/decisions.md`.
- Gate: if Apps Script web apps do not load for students, switch to option C (GitHub Pages
  front + Apps Script JSON endpoint) or another host **before** building.

### Phase 1 — Vertical slice (dev 2–3 pd; content 2–3 pd)

Deliver a working end-to-end flow with a **small** bank:

- Sheet tabs from `templates/`; 2 domains fully populated (`core` + one other), 6 items each;
  16 interest items (2 per domain, can be drafted quickly and reviewed later).
- Apps Script: `getSessionConfig`, `submitSession`, `computeReport`; client state machine;
  report screen.
- Validator `scripts/check-items` (rules in `data-model.md` §5); engine unit tests for staircase,
  band rule, tie handling.
- Manual test matrix: 2 phones (Android/iOS), desktop; RTL + code blocks; skip; reload mid-session;
  duplicate submit; two simultaneous submits.

Exit check: one real student can complete the flow on a phone and the Sheet has correct rows.

### Phase 2 — Pilot (1–2 pd + 1–2 weeks calendar)

- Recruit 10–20 students across undergrad years and master's.
- Collect: completion time, dropout point, skip rate, open feedback (1 Form question), item
  statistics (p-value, distractor counts, time), item-total correlations once N is meaningful.
- Fix unclear stems, non-functioning distractors, and any item with a disputed key.
- Re-run the sessions that hit problems.

Exit check: median completion ≤ 15 min; < 20% abandon before the report; no unresolved item
validity complaint; zero data-loss reports.

### Phase 3 — Full bank + polish (dev 1–2 pd; content 3–5 pd)

- Finish all 8 domains: 6–10 reviewed items each (aim 60–80), each difficulty 1–5 represented.
- Add per-choice feedback for every item; add starter projects and roadmap links per domain.
- Optional: roster-free coordinator view (a read-only aggregate via `getSummary(token)` or just
  Sheet pivot tables).
- Accessibility pass: keyboard, focus, contrast, screen-reader labels, RTL reading order; test
  code blocks inside RTL text.

Exit check: validator passes; blueprint coverage table complete; 3 test sessions pass.

### Phase 4 — Optional later (only with evidence)

| Experiment | Trigger | Effort |
|---|---|---|
| Elo difficulty updates + recalibration | ≥ 200–500 responses | 1–2 pd |
| Runtime "coach" hint via zceaai, feature-flagged | pilot shows demand and guardrail review passes | 1–2 pd |
| Static GitHub Pages front (option C) | Apps Script UI limits or slow loads | 1–2 pd |
| English UI | non-Persian audience | 0.5–1 pd |

## 3. Effort summary

| Work | Estimate |
|---|---|
| Phase 0 decisions + smoke test | 0.5–1 pd |
| Phase 1 dev + tests | 2–3 pd |
| Phase 1 content (12 items + 16 interest items, reviewed) | 2–3 pd |
| Phase 2 pilot analysis | 1–2 pd |
| Phase 3 full bank (48–68 more items drafted + reviewed) | 3–5 pd content + 1–2 pd dev |
| **Total to a full MVP** | **≈ 9–15 pd** spread over 2–4 weeks |

The content review is the bottleneck, not the code — plan reviewer time early.

## 4. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Google services hard to reach from Iran (OPEN) | unknown | high | Phase 0 smoke test before building; fallback = static front + Apps Script API, or another host |
| Owner's consumer Gmail quota too low | medium | medium | 100-student cohort fits 20k URL Fetch/day and 30 concurrent with retries; use Workspace account if available; no triggers in MVP |
| Class finishes at once → >30 simultaneous executions | medium | low | Short lock section, idempotent retries with backoff, save report locally if submit fails |
| Item review becomes the bottleneck | high | medium | LLM drafts + checklist review, 2 reviewers for security/algorithms items, cap 60–80 items for v1 |
| Flawed item (ambiguous key) reaches learners | medium | medium | Review rubric + hide AI/human authorship + pilot item stats + quick retire path |
| Overclaiming ("placement test") | medium | high | Report copy fixed and reviewed; honesty line everywhere; no single % score |
| Privacy / contact data exposure | low | high | Contact optional, separate column, excluded from aggregates, retention date set before pilot |
| RTL + code blocks break on mobile | medium | medium | Test matrix in Phase 1; `<pre dir="ltr">`; only short snippets |
| LLM runtime dependency / terms | low (not in MVP) | high | L2 only behind flag, fallback static, measured before launch |
| Low motivation → careless answers | medium | medium | Short session, friendly copy, report with useful next steps; interpret low-time answers with caution in analysis |

## 5. What "done" looks like for the MVP

- [ ] A student opens a link on a phone, finishes in ≤ 15–20 min, sees a Persian report with two
      axes and next steps.
- [ ] The Sheet contains Sessions, Answers, Reports rows; a duplicate submit does not duplicate.
- [ ] Validator passes; all published items have `reviewer` and `reviewed_at`.
- [ ] Report copy contains the honesty line and no "placement" claim.
- [ ] Iran access was actually verified and recorded.
- [ ] Decisions log updated with the results of the pilot.

## 6. Immediate next actions (in order)

1. Decide owner account and cohort; write the consent text.
2. Run the Phase 0 smoke test from Iran.
3. Create the Sheet from `templates/` and fill `core` items (6) as the vertical-slice bank.
4. Build the Apps Script slice and the validator.
5. Pilot with 10–20 students; analyze; then scale the bank.
