# Design — data model (Google Sheet `quizz-master`)

One spreadsheet, one tab per table. Headers are exact; template CSVs are in `templates/`.
Date/time columns are ISO-8601 strings written by Apps Script (`new Date().toISOString()`).
All JSON cells are strings created with `JSON.stringify`.

## 1. `Config` — key/value

| key | example | meaning |
|---|---|---|
| `bank_version` | `2027.01-pilot1` | bump on every published-bank change; stored with each session |
| `items_per_domain` | `4` | served skill items per measured domain |
| `interest_items_per_domain` | `2` | interest items per domain |
| `interest_scale_min` / `interest_scale_max` | `1` / `5` | liking scale bounds |
| `report_text_version` | `r1` | bump when report copy changes |
| `llm_coach_enabled` | `FALSE` | phase 2 feature flag |
| `contact_retention` | `end-of-term` | human-readable retention note |

## 2. `Domains`

| column | example | notes |
|---|---|---|
| `domain_id` | `systems` | stable slug; one of the 8 in `mechanism.md` |
| `label_fa` | `سیستم‌ها و زیرساخت` | |
| `label_en` | `Systems & infrastructure` | |
| `description_fa` | one sentence | shown in report |
| `roadmap_slugs` | `linux-roadmap,networking-roadmap,cloud-roadmap` | comma-separated, existing SACE roadmap folder names |
| `cs2023_refs` | `OS,NC,PDC,SF` | knowledge-area codes |
| `swebok_refs` | `Operations,Computing Foundations` | SWEBOK v4 KA names |
| `active` | `TRUE` | |
| `sort_order` | `5` | display order |

Template: `templates/domains.csv` (8 rows filled in).

## 3. `Topics`

| column | example | notes |
|---|---|---|
| `topic_id` | `core.git-basics` | stable slug, unique |
| `domain_id` | `core` | must exist in `Domains` |
| `label_fa` | `مبانی گیت` | |
| `label_en` | `Git basics` | |
| `cs2023_unit` | `SE-Tools & Environments` | optional reference |
| `swebok_ka` | `Configuration Management` | optional reference |
| `active` | `TRUE` | |

## 4. `InterestItems`

| column | example | notes |
|---|---|---|
| `interest_id` | `int-systems-1` | unique |
| `domain_id` | `systems` | |
| `prompt_fa` | `دوست دارم بفهمم یک درخواست شبکه چه مسیری طی می‌کند.` | activity-liking statement |
| `sort_order` | `1` | |
| `active` | `TRUE` | |
| `bank_version` | `2027.01-pilot1` | |

Rules: exactly `interest_items_per_domain` active items per active domain; statements describe an
**activity**, not a self-rating of skill; no item copied from O*NET.

## 5. `Items` — the skill bank

| column | example | notes |
|---|---|---|
| `item_id` | `core.trace-01` | unique, stable; never reuse an ID for different content (retire and create a new ID) |
| `domain_id` | `core` | |
| `topic_id` | `core.loops` | must belong to `domain_id` |
| `difficulty` | `3` | integer 1–5, ladder in `content-blueprint.md` |
| `kind` | `code_trace` | `mcq` \| `code_trace` \| `output_predict` |
| `prompt_fa` | متن پرسش | Persian stem; may say «خروجی قطعه‌کد زیر چیست؟» |
| `code` | `for (let i=0;i<3;i++) console.log(i);` | optional; raw code without fences; rendered in LTR `<pre>` |
| `choices_fa` | `["0 1 2","1 2 3","0 1 2 3","خطا"]` | JSON array of exactly 4 distinct non-empty strings |
| `answer_index` | `0` | 0-based, 0–3 |
| `feedback_fa` | `["درست است: ...","اشتباه: ...","...","..."]` | JSON array of 4; explains why each option is right or which misconception it matches |
| `hint_fa` | یک خط راهنما | shown on request before answering (static) |
| `explanation_fa` | توضیح کوتاه پس از پاسخ | 1–3 sentences |
| `source` | `CS2023 SE-Construction` or URL | provenance of the concept; not shown to learners |
| `author` | `llm-draft` or initials | who drafted it |
| `status` | `reviewed` | `draft` → `reviewed` → `published` → `retired` |
| `reviewer` | initials | required once status ≥ reviewed |
| `reviewed_at` | `2027-01-10` | required once status ≥ reviewed |
| `bank_version` | `2027.01-pilot1` | version in which it was published |

**Status lifecycle**

- `draft` — written, may be LLM-drafted, never served.
- `reviewed` — a human checked content and key; recorded. May still be unpublished while the bank is assembled.
- `published` — served by the web app. Requires `reviewer` + `reviewed_at`.
- `retired` — never served again; kept for history. Sessions that used it keep their `bank_version`.
- Any edit to `prompt_fa`, `choices_fa`, `answer_index`, or `code` on a published item must reset
  `status` to `draft` and bump `bank_version` (a changed item is a new item; prefer a new `item_id`).

**Structural validation rules** (to implement in `scripts/check-items`, adapted from the mathquiz
validator idea):

1. `item_id` unique; ID pattern `^[a-z0-9]+\.[a-z0-9-]+$`.
2. `domain_id` active; `topic_id` exists and belongs to the same domain.
3. `difficulty` integer in 1–5.
4. `choices_fa` parses to **4** strings; each non-empty after `.strip()`; all distinct after `.strip()`.
5. `answer_index` integer 0–3; no duplicate `item_id` rows.
6. `feedback_fa` parses to 4 non-empty strings; the correct option's text states it is correct.
7. `hint_fa` and `explanation_fa` non-empty for published items.
8. `kind != mcq` requires non-empty `code`.
9. Published items require `reviewer`, `reviewed_at`, `source`.
10. Per active domain: **≥ 6 published items, and at least one at each difficulty 1–5**.
11. Warnings (not errors): correct option is the longest and > 1.25× the mean length of the other
    options; any option contains «همهٔ موارد» / «هیچ‌کدام» (all/none of the above); stem is negative
    («کدام گزینه نادرست است؟») — use sparingly and double-check.
12. Every string cell checked with `.strip()` (the workspace's false-negative lesson).

## 6. `Sessions` — one row per completed session

| column | example | notes |
|---|---|---|
| `session_id` | `s_9f2c...` | random 16 chars, generated client-side; idempotency key |
| `report_code` | `K7M2QX9R` | 8 chars, no ambiguous glyphs; unique |
| `created_at` | `2026-12-31T10:12:00.000Z` | server time on submit |
| `bank_version` | `2027.01-pilot1` | |
| `consent_at` | `2026-12-31T10:12:00.000Z` | empty → not stored (see mechanism §5) |
| `degree` | `undergrad` | `undergrad` \| `master` |
| `year` | `3` | `1`–`4` or `master` |
| `goal` | `roadmap` | `roadmap` \| `self-check` \| `project` |
| `exposure` | `programming,databases` | comma-separated intake checkboxes (may be empty) |
| `top_domains` | `systems,data_ai` | top 2 interest domains (comma-separated, ordered) |
| `measured_domains` | `core,systems,data_ai` | 3 tested domains, `core` first |
| `duration_ms` | `812000` | client-reported; sanity-capped server-side |
| `contact` | *(empty)* | optional, opt-in; only here; excluded from aggregates |
| `lang` | `fa` | |

## 7. `Answers` — one row per **served** skill item (≤ 12 per session)

| column | example | notes |
|---|---|---|
| `session_id` | `s_9f2c...` | |
| `order_index` | `1` | 1..12, order served |
| `domain_id` | `core` | |
| `item_id` | `core.trace-01` | |
| `difficulty` | `3` | copied from the item at serve time (survives retagging) |
| `selected_index` | `2` | `0`–`3`, empty if skipped |
| `correct` | `FALSE` | `TRUE`/`FALSE`; empty if skipped |
| `skipped` | `FALSE` | `TRUE`/`FALSE` |
| `time_ms` | `41000` | capped at e.g. 10 min per item |
| `target_before` | `2` | staircase target for this domain before the item |
| `target_after` | `3` | after the item (unchanged on skip) |
| `hint_used` | `FALSE` | |

A server-side check recomputes `correct` from the item's `answer_index`; the client value is not
trusted.

## 8. `Reports` — canonical report payload (one row per session)

| column | example | notes |
|---|---|---|
| `report_code` | `K7M2QX9R` | unique |
| `session_id` | `s_9f2c...` | |
| `created_at` | `2026-12-31T10:12:00.000Z` | |
| `report_text_version` | `r1` | |
| `interest_json` | `{"core":4.0,"systems":4.5,...,"unknown":1}` | per-domain mean or null + `?` count |
| `skill_json` | `[{"domain":"core","band":"working","best_correct":3,"correct":3,"answered":4,"served":4,"confidence":"medium"}]` | |
| `selected_json` | `{"top":["systems","data_ai"],"tied":["design"],"measured":["core","systems","data_ai"]}` | |
| `next_steps_json` | `[{"domain":"systems","roadmap":"linux-roadmap","stage":"...","project":"..."}]` | |

Keep the JSON columns as the machine-readable record; the rendered report text can be regenerated
from `report_text_version`.

## 9. Optional tabs

- `Feedback` — `session_id, created_at, rating (1–5), comment, wants_more (TRUE/FALSE)` (or use a
  Google Form for this).
- `LLMLogs` (phase 2 only) — `log_id, session_id, item_id, kind, provider, model, prompt_chars,
  response_chars, latency_ms, status, created_at`. Never store keys or full PII.

## 10. Storage and versioning notes

- One session ≈ 1 Sessions row + 1 Reports row + ≤ 12 Answers rows = 14 rows. 10,000 sessions ≈
  140,000 rows — far below 20,000,000 cells; each row well under the 50,000-char cell limit.
- `bank_version` is copied into every session and answer record so old sessions remain
  reproducible after the bank changes.
- Never delete rows from `Answers`/`Reports`; retirement is a status change on items.
- The Sheet is the backup: File → Make a copy before bulk edits; restrict edit access to the
  content team; do not put real contact data in a copy that gets shared.
