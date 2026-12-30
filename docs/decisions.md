# Decision log and open questions

Format: one row per decision. Date = 2026-12-31 unless noted. Status: `accepted`, `proposed`,
`open`, `rejected`. Evidence lives in `docs/research/`.

| id | Decision | Status | Why / evidence |
|---|---|---|---|
| D-001 | Deliver research + design docs before any product code. | accepted | User asked to minimize loss and effort; most risks are design/validity risks, not coding risks. |
| D-002 | Measure **interest** and **skill** as two separate axes; never combine into one score; report both with a 2×2 cross-tab. | accepted | Different constructs; disagreement is the useful signal (research 02 §1; hub pathfinder only self-reports level). |
| D-003 | Google **Forms is not the adaptive engine**. Use it at most for optional pre-registration/consent or feedback. | accepted | Forms branching is section-level for multiple choice/dropdown only; add-ons cannot change the respondent view; no dynamic scoring/report (research 01 §1). |
| D-004 | Google **Sheets = item bank + response log + report store**; **Apps Script web app** (`ANYONE_ANONYMOUS`, execute as owner) = dynamic quiz engine and glue. | accepted | 300-item bank ≈ 1.5 MB; 20M cells/100 MB; web app does `doGet`/`doPost` + HtmlService; one load + one submit per session fits quotas (research 01 §2–3, design architecture). |
| D-005 | Adaptive skill axis for MVP = **staircase** starting at difficulty 2, 4 served items per domain, 3 domains (`core` + top 2 interests) = 12 items; band from highest difficulty answered correctly; confidence from item count. | accepted | Simpler and honest with small N; Elo/IRT need 200–250+ learners and response data (research 02 §4; mechanism). |
| D-006 | **No runtime LLM in the MVP.** LLM is used at **authoring time** (draft items, distractors, Persian wording, explanations) with mandatory named human review; runtime coach only later behind a flag with guardrails. | accepted | LLM MCQs have substantial flaw rates (37% in one study; <1–45% review range); LLM grading weak on mid/higher-order; automation bias in review (research 02 §5, 03). |
| D-007 | **Do not depend on the Gemini API** for learners in Iran; treat it as unavailable for runtime. | accepted | Iran is absent from the official available-regions list; terms restrict access to available regions (research 03 §3). |
| D-008 | Runtime LLM (phase 2 only) would go through SACE's **`zceaai` gateway** or another provider whose terms and access fit Iran, server-side with static fallback. | proposed | zceaai is OpenAI-compatible, free, no-KYC, 30 req/min per IP, 20 s timeout; access from Iran untested (research 03 §4). |
| D-009 | Topic map anchored to **CS2023 KAs / SE units** and **SWEBOK v4**; 8 quiz domains; items reviewed for misconception-grounded distractors; code-trace/output items preferred over definition recall. | accepted | Public blueprint makes the bank auditable; concept inventories show item quality comes from misconception work (research 02 §3, blueprint). |
| D-010 | **Persian-first, RTL** learner UI; maintainer docs in English; code snippets isolated LTR. | accepted | Target students are at SACE/Zand; mathquiz already Persian-first; RTL audit remains a known gap there. |
| D-011 | **Anonymous by default**; no name/email required; optional contact column only; k ≥ 5 in public aggregates; retention set before pilot. | proposed | Privacy and low friction; small cohorts make free text + year identifying. |
| D-012 | Store every served skill answer as a row (not just totals) with `bank_version`, `difficulty`, `target_before/after`, `time_ms`. | accepted | Needed to recalibrate difficulty, compute item stats, and move to Elo/IRT later (research 02 §4; data model). |
| D-013 | MVP front end is a plain-JS single-page app served by HtmlService, mobile-first, no framework/build step. | proposed | Small payload, mobile networks, no toolchain inside Apps Script; can move to static hosting later. |

## Open questions (need a human answer or a test)

| id | Question | Owner | How to close |
|---|---|---|---|
| Q-001 | Do Google Forms, Sheets, and an `ANYONE_ANONYMOUS` Apps Script web app load and work from the target network in Iran (campus + mobile data)? | Shai / association | Phase 0 smoke test with a 5-person check; record date and result here |
| Q-002 | Is the quiz for Zand students only, or all Iranian SE students? Does that change language/level mix? | Shai | Decide before content writing |
| Q-003 | Consumer Gmail or Google Workspace account owns the Sheet/web app? (quotas differ ~4–5×) | Shai | Decide at Phase 0 |
| Q-004 | Who reviews items (at least one SE + one CS-theory reviewer)? How many items can they review per week? | Shai | Name reviewers; set a realistic bank cap |
| Q-005 | Consent text and retention period for Sessions/contact data | Shai | Write text; add to intake; put retention in `Config` |
| Q-006 | Start the pilot with undergrad only, or undergrad + master's together? | Shai | Decide pilot cohort |
| Q-007 | Is an English UI ever needed? (probably not for v1) | Shai | Defer; costs 0.5–1 pd |
| Q-008 | If runtime LLM is piloted later, which provider is reachable and allowed? | Shai | Test zceaai from Iran; check terms |
| Q-009 | Should the report link to a specific roadmap stage or just the roadmap? | Shai + content | Use roadmap link for v1; add stage mapping after reading each roadmap's stage list |
| Q-010 | Where is the quiz promoted (hub, Telegram, classroom)? | Shai | Not blocking; affects load expectations only |
