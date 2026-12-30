# Design — architecture

**Status:** proposed for MVP. Code lives in an Apps Script project (not in this git repo yet).

## 1. Recommended architecture (MVP)

```
                 ┌──────────────────────────────────────────────┐
                 │  Google Sheet: quizz-master (owner account)   │
                 │  Config · Domains · Topics · Items ·          │
                 │  Sessions · Answers · Reports · Feedback      │
                 └───────────────▲──────────────────────────────┘
                                 │ read at page load / append on submit
┌─────────────┐   HTTPS   ┌──────┴───────────────────────────────┐
│  Student    │──────────▶│  Google Apps Script web app           │
│  (phone,    │  /exec    │  doGet → Index.html (HtmlService)     │
│  no login)  │◀──────────│  google.script.run.getSessionConfig() │
│             │           │  google.script.run.submitSession()    │
│  browser    │           │  computeReport() (server, canonical)  │
│  engine:    │           │  coachHint()  [phase 2, flag]         │
│  intake →   │           │  UrlFetchApp → zceaai gateway [L2]    │
│  interest → │           └──────────────────────────────────────┘
│  adaptive   │
│  skill →    │        Offline (content team):
│  submit     │        LLM draft → human review → Sheet row (status=published)
└─────────────┘
```

**Why this shape**

- Adaptivity needs per-answer logic, which Forms cannot do (`research 01`). The item bank is fully
  loaded once; the adaptive loop runs **client-side** with no per-answer server round trip.
- One server call at start (`getSessionConfig`) and one at the end (`submitSession`) keeps execution
  short and quota low, and keeps all writes in one place.
- The Sheet is the single source of truth, editable by non-developers. No need for a second CMS.
- Everything runs on a free Google account, no server, no card.

## 2. Components

| Component | Technology | Responsibility |
|---|---|---|
| **Sheet `quizz-master`** | Google Sheets | Tabs in `data-model.md`; authors edit items, reviewer sets `status` |
| **Apps Script project** | bound to the Sheet (simplest) or standalone | `Code.gs` (web app + submit + report), `Index.html`, `app.js.html`, `styles.html` |
| **Web app** | HtmlService, `ANYONE_ANONYMOUS`, execute as deployer | Serves the SPA; exposes `submitSession` |
| **Client engine** | plain JS (no framework; mobile-first, RTL) | Intake, interest scoring, staircase selection, rendering |
| **Report** | Server-side `computeReport()` returning JSON, client renders + print | Canonical bands/next steps; also stored in `Reports` tab |
| **Authoring pipeline (offline)** | local script/any LLM → Sheet | Draft items with misconception distractors, Persian rewording; `status=draft` |
| **Runtime LLM (optional, phase 2)** | Apps Script `UrlFetchApp` → zceaai `/v1/chat/completions` | Hints only; off by default; static fallback |

Plain JS (or a single small `app.js` bundled by hand) is deliberate: an Apps Script HTML app has
no build step and a low size/performance budget on mobile.

## 3. Request flow

1. Student opens `https://script.google.com/.../exec`.
2. `doGet(e)` returns `Index.html` (with `setXFrameOptionsMode(ALLOWALL)` if it will be iframed in the hub).
3. `app.js` calls `google.script.run.getSessionConfig()` → `{config, domains, items(status=published)}`
   (one read of the Sheet; a short `CacheService` cache of the serialized bank is optional —
   check its per-key size and TTL limits if used; for MVP, skip it if the read is fast enough).
4. Client runs stage 0 → 1 → 2. Only `session_id` (random), answers, timings and report payload
   are collected.
5. `google.script.run.submitSession(payload)`:
   - server validates: all IDs exist in published bank, one answer per id, domain counts ≤ 4,
     `report_code` unused, payload size bounded;
   - `LockService.getScriptLock().waitLock(20000)` → append `Sessions`, `Answers` (one
     `setValues` of up to 12 rows), `Reports` → `SpreadsheetApp.flush()` → release lock;
   - compute report server-side from stored answers (never trust client bands);
   - return `{report_code, report}`; the client shows the report.
   - If the lock or write fails: return an error; the client retries twice with backoff (2 s,
     6 s), then shows "couldn't save" + a downloadable/printable report — **never lose a completed
     session silently**.
6. Report retrieval (optional, later): `getReport(code)` reads `Reports` by `report_code`.
   Requires `google.script.run` (public web app), no auth. Rate-limit by code length/format.

## 4. Concurrency and quotas

From `research 01 §3`:

| Constraint | Value (consumer) | Design response |
|---|---|---|
| Execution time | 6 min | Each server call is a single Sheet read or a single small batch write |
| Simultaneous executions | 30 / user | Worst case: a class finishing together. Lock section is one `setValues` batch (well under 1 s). Client retries with backoff. If >30 simultaneous calls hit the cap, Apps Script returns errors → retry. |
| URL Fetch | 20,000/day | Only if L2 engine enabled: ≤ 3 calls/session |
| Trigger runtime | 90 min/day | No triggers needed for MVP; a weekly aggregation script would use seconds |
| Sheet cells | 20,000,000 | 10,000 sessions × (1 session + 12 answers + 1 report) ≈ 140k rows — fine |

**Brute capacity calculation for a 100-student class:** one submit per student, each ~1–2 s
server work, arrival spread over minutes → trivial. If everyone clicks "finish" at the same
second, up to 30 run at once; the rest get a 429-style error and the client retries. That is the
only real pressure point, and it is bounded by the retry, not by data loss.

**Submission idempotency:** client generates `session_id` (UUID-ish) and the server rejects a
duplicate `session_id`. On retry after a network timeout, the server returns the existing report
instead of writing twice.

## 5. Security

- No secret in HTML/JS. Optional LLM key + provider URL live in `Script Properties` (9 KB/value).
- Access: `ANYONE_ANONYMOUS`, execute as owner — students don't need a Google account. This means
  the Sheet owner's daily quota is shared by all; fine for cohorts, not for thousands/day.
- Validate everything server-side: allowed keys, item ids, answer indexes, size limits (e.g.
  reject payloads over 64 KB), integer ranges.
- Escape all text rendered into the DOM (`textContent`, never `innerHTML` for item/student text);
  code snippets in `<pre dir="ltr">`.
- Report code: 8 chars from an unambiguous alphabet (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`), ~40
  bits; enough for a low-stakes report, not a secret credential.
- No PII in prompts; no logging of full payloads to console in production.
- The item bank is sent to the browser. That is acceptable: quiz answers are not secret and the
  quiz is low-stakes. Do not send `reviewer`, `source` notes, or draft items.

## 6. Alternatives considered

| Option | Verdict |
|---|---|
| **A. Pure Forms + section branching** | Rejected: no per-item adaptation, no dynamic report, 75-section ceiling (`research 01`). Keep Forms for optional pre-registration and post-quiz feedback. |
| **B. Apps Script web app + Sheets (chosen)** | One platform, free, owner-owned Sheet, easy authoring. Limits: 30 simultaneous executions, HTML app maintainability, Apps Script quotas. Acceptable for a student-cohort diagnostic. |
| **C. Static site (GitHub Pages, like mathquiz) + Apps Script JSON API** | Later option if the UI outgrows HtmlService or if a CDN is wanted. More moving parts (CORS, two deployments). The client engine is already a static bundle, so migration is cheap. |
| **D. Cloudflare Worker + D1 + static site** | Only if scale goes to thousands/day or L2 streaming LLM is needed. Not now; adds ops and a second account. |

## 7. Planned Apps Script layout (when built)

```
apps-script/                 ← lives in the Apps Script project, mirrored here when code starts
  Code.gs                    doGet, getSessionConfig, submitSession, computeReport, getReport
  Llm.gs                     coachHint, provider client (phase 2, feature-flagged)
  Index.html                 shell, includes styles + scripts
  styles.html                RTL, mobile-first, Vazirmatn (self-hosted/embedded or system fallback)
  app.js.html                state machine: intake → interest → skill → report
  engine.js.html             scoring + staircase (pure functions, unit-testable separately)
```

`engine.js` stays pure (no DOM, no `google.script.run`) so the same rules can be tested locally
with Node and copied verbatim to the client.

## 8. Optional Google Forms use

- **Pre-registration / consent** (optional): a Form for classes where the instructor wants a list
  before the session; its linked Sheet can be a separate file. Not required — the web app intake
  already collects the needed fields.
- **Feedback**: a 3-question Form linked at the end of the report.
- Branching inside Forms is never used for skill measurement.

## 9. Deployment checklist (future)

1. Sheet created from `templates/`, items reviewed, validator passes.
2. Apps Script bound, `appsscript.json` web app access set, deploy as web app (execute as owner,
   anyone).
3. Smoke test from the target network in Iran (Phase 0 OPEN item).
4. Pilot with 10–20 students; check `Sessions`/`Answers` rows.
5. Owner's Apps Script dashboard checked after pilot (executions, failures, quota).
