# Research 01 — Google stack limits

**Question:** can Google Forms + Google Sheets + Google Apps Script run a dynamic quiz that
adapts item selection to the learner's answers?

**Access date for all sources below: 2026-12-31.** Quota numbers change; re-check the official
page before relying on one.

## 1. Google Forms — a static survey with jump logic

What Forms can do:

- Add up to **300 pieces of content** and up to **75 sections** per form
  ([Edit your form](https://support.google.com/docs/answer/2839737?hl=en)).
- Route to a section based on the answer to a question, but only for **Multiple choice** and
  **Dropdown** questions, and only **section to section** ("Go to section based on answer"). No
  AND/OR conditions across questions; no branch on checkbox answers
  ([Create a quiz with Google Forms / section branching](https://support.google.com/docs/answer/141062?hl=en)).
- Auto-grade multiple-choice, checkbox, dropdown, and short-answer items in quiz mode, with
  per-question feedback
  ([Forms API grading guide](https://developers.google.com/workspace/forms/api/guides/setup-grading)).

What Forms cannot do — the three things an adaptive quiz needs:

1. **Pick the next item from a bank using the learner's answers.** Branching is a fixed,
   hand-authored section graph. A 60-item bank with difficulty-based selection is not expressible.
2. **Compute a score mid-session** and use it to choose the next question.
3. **Return a personalised, data-driven report** after the form.

Two more hard limits worth knowing:

- **Forms add-ons extend the editor only.** "Forms add-ons can't extend the form that is
  presented to potential respondents"
  ([Forms add-ons](https://developers.google.com/workspace/add-ons/editors/forms)).
- **The Forms API can create and read forms but cannot submit responses** for a learner; postings
  are only via the public form page. Forms created through the API after **2026-06-30** start
  unpublished until `setPublishSettings` is called
  ([Forms API changes](https://developers.google.com/workspace/forms/api/guides/api-changes-to-google-forms),
  [setPublishSettings](https://developers.google.com/workspace/forms/api/reference/rest/v1/forms/setPublishSettings)).
  API limits: read 975/min/project, expensive read (`responses.list`) 450/min/project, write
  375/min/project; per-user limits are lower
  ([Forms API limits](https://developers.google.com/workspace/forms/api/limits)).

Form response limits (since September 2026): **1 GB storage and 500,000 responses per form**
(was 50,000 responses / 500 MB). Earlier UI thresholds still apply: **10,000** responses —
question/individual views and CSV time order may be unavailable; **50,000** — the response summary
may not show; **100,000** — responses may stop syncing to the linked Sheet
([View & manage form responses](https://support.google.com/docs/answer/139706?hl=en)).

**Conclusion:** Forms is the right tool for a fixed pre-registration / consent / background
questionnaire, or for a post-quiz feedback form. It is **not** the adaptive quiz engine.

## 2. Google Sheets — the item bank and the response log

- **20,000,000 cells** per spreadsheet, **100 MB** converted file size; the cell limit doubled
  from 10,000,000 and became generally available on **2026-09-10**
  ([Drive file limits](https://support.google.com/drive/answer/37603?hl=en),
  [Workspace update](https://workspaceupdates.googleblog.com/2026/09/doubled-cell-limits-in-google-sheets-now-generally-available.html)).
- **50,000 characters per cell**
  ([Drive file limits](https://support.google.com/drive/answer/37603?hl=en)).
- A 300-item bilingual bank is roughly 300 rows × < 5 KB ≈ 1.5 MB — well inside the limits.
- **Concurrency:** writes from Apps Script should use `LockService.getScriptLock()` around the
  short write section, plus `SpreadsheetApp.flush()` while holding the lock
  ([LockService](https://developers.google.com/apps-script/reference/lock/lock-service)).
  A community benchmark measured failure thresholds around **~35 concurrent writers** for Forms
  and **~60** for Apps Script Web Apps without adequate locking, and showed locking matters
  ([Tanaike benchmark, 2021](https://tanaikech.github.io/2021/09/15/benchmark-concurrent-writing-to-google-spreadsheet-using-form)).
  This is secondary evidence, not Google documentation — treat as a warning to keep critical
  sections small and retry, not as a guarantee.
- Batch reads/writes with `getValues()` / `setValues()` instead of per-cell calls
  ([Best practices](https://developers.google.com/apps-script/guides/support/best-practices)).

## 3. Google Apps Script — the dynamic layer

### Web apps

- `doGet(e)` / `doPost(e)` return HTML (`HtmlService`) or JSON (`ContentService`)
  ([Web Apps guide](https://developers.google.com/apps-script/guides/web)).
- Access can be set to **Anyone** (`ANYONE_ANONYMOUS`), and execution can run **as the deploying
  user** (`USER_DEPLOYING`) or as the accessing user. Deploying as owner means a public link works
  without a Google login for students, and quotas are counted against the owner account
  ([Web app manifest](https://developers.google.com/apps-script/manifest/web-app-api-executable),
  [Web Apps guide](https://developers.google.com/apps-script/guides/web)).
- If embedded in another page, `HtmlService` needs `setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)`.

### Quotas (checked 2026-09-03 page, read 2026-12-31)

| Limit | Consumer (personal Gmail) | Google Workspace |
|---|---|---|
| Script runtime per execution | 6 min | 6 min |
| Trigger total runtime | 90 min/day | 6 hr/day |
| URL Fetch calls | 20,000/day | 100,000/day |
| URL Fetch response size | 50 MB | 50 MB |
| Simultaneous executions per user | 30 | 30 |
| Simultaneous executions per script | 1,000 | 1,000 |
| Triggers per user per script | 20 | 20 |
| Properties: value / total store | 9 KB / 500 KB | 9 KB / 500 KB |
| Custom function runtime | 30 s | 30 s |

Source: [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas).
Quotas are per user, reset 24 hours after the first request, and can change.

### Consequences for the design

- **One page load, one result save per session.** The web app fetches the published item bank and
  config at page load, runs the adaptive loop **in the browser**, and posts the finished session
  once. This avoids per-answer server calls, keeps each execution near the 6-minute limit by
  default, and minimises quota use.
- **Concurrency is the real limit** (30 simultaneous executions per user). A class ending at the
  same minute can produce >30 submits at once. Mitigate with a short lock section, client-side
  retry with backoff, and (later) a queue row per submit processed by a time trigger.
- **No per-request secrets.** API keys live in Script Properties; the browser never sees them.

### Quota rough math (100 students, one session each)

- Sheet reads: 100 (one config + bank read per session; cache in `CacheService` if needed).
- Sheet writes: 100 submits → ~100 Sessions rows + ~1,200 Answers rows, batched per submit.
- LLM (only if enabled later): 1–3 URL Fetch per session → ≤ 300 calls vs 20,000/day.
- Conclusion: **volume is fine for a course cohort.** The 30-simultaneous-execution ceiling and
  the 6-minute limit are the constraints to design around.

## 4. Implication table

| Need | Native Forms | Sheets | Apps Script web app |
|---|---|---|---|
| Human-edited item bank | poor | **yes** | reads it |
| Adaptive next-item selection | **no** | — | **yes** (client engine) |
| Mid-session scoring & stop rules | **no** | — | **yes** |
| Save answers per item | only form responses | **yes** | **yes** |
| Personalised report | no | formulas only | **yes** |
| Public link without Google login | **yes** | — | **yes** (`ANYONE_ANONYMOUS`) |
| Rate/capacity | high (500k responses) | high | ~30 concurrent executions/user |

## OPEN

- **Google access from Iran is untested.** Whether Forms, Sheets, and an Apps Script web app are
  reachable and usable from the target students' network (and whether a Google login is needed
  for anything) has not been measured. **Test first** with a 5-person smoke test: one Form, one
  Sheet-backed Apps Script web app, from the campus network and mobile data.
- Whether the test account is consumer Gmail or a Google Workspace account — it changes the
  trigger and URL Fetch quotas by 4–5×.
