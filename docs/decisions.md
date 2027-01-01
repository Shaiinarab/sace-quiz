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
| D-013 | MVP front end is a plain-JS single-page app served by HtmlService, mobile-first, no framework/build step. | superseded by D-014 | Small payload, mobile networks, no toolchain inside Apps Script; can move to static hosting later. |
| D-014 | Implementation stack (user asked for fastest path): static SPA (plain HTML/CSS/ES modules, zero npm deps, `web/` → `dist/`) hosted on **Vercel**, content as repo JSON (`content/`), no Google dependency. | accepted (2026-12-31) | Removes the untested Iran–Google dependency (Q-001) and Apps Script quotas; `dist/` is portable to GitHub Pages if Vercel is blocked. Supersedes the hosting parts of D-004 and D-013. |
| D-015 | Minimal backend = **Cloudflare Worker + D1** (optional at runtime): `POST /api/sessions` re-grades by replaying deterministic selection with `src/engine.js`, stores session + every skill answer in D1, idempotent by `sessionId`, returns an 8-char `report_code`; `GET /api/reports/:code`; `GET /health`. Empty `QUIZ_API_BASE` = local-only report with an explicit "server save off" message. | accepted (2026-12-31) | Free tier, no server; one shared engine keeps client and server scoring identical; replay validation rejects tampered item order. |
| D-016 | Pilot content: 48 skill items (8 domains × 6, difficulties 1–5) + 16 interest items, all **LLM-drafted, not reviewed** (`status: "draft"`, `author: "llm-draft"`, `reviewer: null`), `config.pilot_mode: true`, `bank_version: "2027.01-pilot1"`; UI shows a pilot warning. | accepted (2026-12-31) | Fastest way to a runnable flow; item review (Q-004) stays a hard gate before claiming validity or turning off pilot mode. |
| D-017 | CI/CD = GitHub Actions: `ci.yml` (validator + tests + build), `deploy-web.yml` (Vercel, skips with notice when secrets absent), `deploy-worker.yml` (D1 migrate + Worker deploy + `/health` smoke test, skips when secrets absent). | accepted (2026-12-31) | Same pattern as SACE `sace-api`: safe before credentials exist, goes live once repo secrets are added. |
| D-018 | No npm dependencies; `wrangler@4` and `vercel@latest` invoked via `npx --yes`; GitHub Actions uses Node 24 only. | accepted (2026-12-31) | Avoids lockfile/install weight and a timed-out local install; Node's built-in test runner covers everything. |
| D-019 | Vercel/Worker deploys wait for explicit user go-ahead and credentials (Cloudflare token/account id absent on this box; GitHub repo not created yet). | accepted (2026-12-31) | Workspace rule: ask before push/deploy; local build + tests + browser E2E are green. |
| D-020 | Frontend = **GitHub Pages** deployed by **GitHub Actions** (`deploy-pages.yml`). No Vercel, no Cloudflare; old Worker/Vercel files archived in `_archive/cloudflare-vercel/`. | accepted (2027-01-01) | User asked for a GitHub-only, free stack. Supersedes hosting parts of D-014 and D-017. |
| D-021 | Hub lists the diagnostic + **10 fixed quizzes** (8 domains + `starter` + `challenge`, 68 questions) generated from the bank into `content/quizzes.json`; `npm run quizzes` regenerates; tests fail on drift. | accepted (2027-01-01) | User asked for links to 10 real quizzes; fixed quizzes also give practice and explanations without a backend. |
| D-022 | Report sharing needs **no backend**: report JSON → base64url in the URL hash (`#r=...`), last-report link in `localStorage`, copy button. API stays optional. | accepted (2027-01-01) | Keeps the site static and reliable; supersedes D-015's mandatory code lookup. |
| D-023 | Optional backend = zero-dependency **Node HTTP server + JSON-file store** (`server/server.mjs`), same API contract and replay validation as the archived Worker, deployable on altare.gg (4 GB RAM) or any Node host via repository variable `QUIZ_API_BASE`. | accepted (2027-01-01) | User has free compute at altare.gg and wants no Cloudflare/Vercel dependency. Supersedes the Cloudflare Worker part of D-015. |
| D-024 | Google Forms + Sheets are an **extra channel for the 10 fixed quizzes only**; generator `google/forms-generator.gs` creates graded Forms + link Sheet; links go in `content/quizzes.json.google_forms`. Google access from Iran stays untested (Q-001). | accepted (2027-01-01) | Forms cannot do adaptive selection (D-003) but are a familiar free format. |
| D-025 | Repo renamed `sace-quiz`; GitHub repo `Shaiinarab/sace-quiz` public, pushed after explicit user instruction "create sace-quiz". | accepted (2027-01-01) | User picked the repo name; workspace rule allows push after explicit ask. |

## Superseded open questions

Q-001 (Google reachability in Iran) and Q-003 (Gmail vs Workspace quota) no longer block the
chosen stack — see D-020/D-024. Q-011 (Vercel/Cloudflare) is closed by D-020 (stack dropped).
New questions: Q-013 (altare.gg API runtime) and Q-014 (running the Google Forms generator).

| id | Question | Owner | How to close |
|---|---|---|---|
| Q-011 | Do Vercel and `*.workers.dev` load from Iran, and can the deploy use Shai's Vercel token + a Cloudflare account? | Shai | Create repo + Vercel project + Cloudflare API token, deploy, test from the target network |
| Q-012 | Item review: who shortens the 28 flagged correct options (longer than distractors) and reviews all 48 pilot items? | Shai + reviewers | Review pass before turning off `pilot_mode` |
| Q-013 | altare.gg app runtime: is Node available, which port is exposed, is HTTPS/public URL provided, and is disk persistent for `server/data/`? | Shai | Open the app panel, start `node server/server.mjs`, set `QUIZ_API_BASE` |
| Q-014 | Who runs `google/forms-generator.gs` once to create the 10 Forms + Sheet and pastes the links? | Shai | Needs a Google account; 5 minutes |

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

> Note: the open-questions table above is the original research list. D-014 supersedes Q-001 and
> Q-003; Q-011 and Q-012 (listed above the table) are the live questions for the current stack.
