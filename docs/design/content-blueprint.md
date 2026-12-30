# Design — content blueprint

**Status:** proposed. This is what makes the bank balanced, auditable, and writable by several
authors. Every published skill item maps to a domain and a topic here.

## 1. Domains → CS2023 / SWEBOK v4 / SACE roadmaps

| domain_id | CS2023 anchors | SWEBOK v4 anchors | SACE roadmap(s) | roadmap stage hint (SE roadmap) |
|---|---|---|---|---|
| `core` | SDF; SE (Construction, Tools & Environments, Teamwork, Verification & Validation) | Construction, Testing, Configuration Management | `software-engineering` | stages 1–3, 5, 7 |
| `design` | SE (Requirements, Software Design, Software Reliability), HCI, SEP | Requirements, Architecture, Design, Quality, Professional Practice | `software-engineering` | stages 3, 6, 8 |
| `algo` | AL, MSF, FPL, SF (discrete/foundations) | Computing Foundations, Mathematical Foundations | `software-engineering`, `zand-researcher` | after stage 3 |
| `data_ai` | DM, AI | — (map to CS2023 DM/AI) | `data`, `ai-roadmap` | SE stage 4 as a bridge |
| `systems` | OS, NC, PDC, SF | Operations, Computing Foundations | `linux-roadmap`, `networking-roadmap`, `cloud-roadmap` | — |
| `security` | SEC | Software Security | `special-ops-roadmap`, `ctf-roadmap` | — |
| `embedded` | SPD (Specialized Platform Development) | Construction, Engineering Foundations | `iot-robotics-roadmap`, `hardware-prototyping-roadmap` | — |
| `research` | SEP (Society, Ethics, Professional), research methods | Professional Practice, Economics | `zand-researcher` | stage 8 |

Sources: [CS2023 knowledge areas](https://csed.acm.org/knowledge-areas/),
[CS2023 SE core](https://csed.acm.org/se-cs-core/),
[SWEBOK v4](https://ieeecs-media.computer.org/media/education/swebok/swebok-v4.pdf),
[SE roadmap track.json](../../../association/roadmaps/software-engineering/track.json)
(8 stages: 1 machine/terminal, 2 Git, 3 small CLI app, 4 data/DB, 5 testing, 6 API, 7 CI &
review, 8 delivery).

`design` and `core` both point at the SE roadmap; the report picks a **stage hint** by domain
and measured band, not a single fixed stage:

| measured band | suggested starting point |
|---|---|
| Foundation / Developing | start at stage 1–2 (or the roadmap's first unchecked stage) |
| Working | stage 3–4 |
| Strong / Advanced | stage 5–8, or go deeper in the interest domain's own roadmap |

For non-SE roadmaps the report links the roadmap page and the first stage; exact stage names
for other roadmaps are an open content task (decisions Q-009).

## 2. Difficulty ladder (1–5)

Used for both authoring labels and the staircase. Anchors below are guides; the pilot
recalibrates them from response data.

| level | label | what the item asks | Bloom-ish | example (domain) |
|---|---|---|---|---|
| 1 | Foundation | recall / recognise a basic term or output of a 1-line snippet | remember | "What does `git status` show?" (`core`) |
| 2 | Developing | apply one concept in a short trace or familiar scenario | understand / apply | output of a 3-iteration loop (`core`); "Which HTTP status for a bad client request?" (`design`) |
| 3 | Working | multi-step trace, debug a small snippet, choose between two approaches | apply / analyse | find the off-by-one bug (`core`); identify the failing step in a 3-node network path (`systems`) |
| 4 | Strong | evaluate a trade-off, predict behaviour of concurrent/recursive code, catch a subtle case | analyse / evaluate | "Which defect does this test miss?" (`core`); SQL join duplicates rows — why? (`data_ai`) |
| 5 | Advanced | reason about invariants, complexity, security models, architecture trade-offs at master's-entry level | evaluate / create | "Which invariant breaks under this interleaving?" (`systems`); "Which scheme resists this attack, and why?" (`security`) |

Rules for authors:

- An item's difficulty is the **level of reasoning**, not the length of the code.
- No item above level 3 should be answerable by keyword matching alone.
- Each item's distractors must each match a **named misconception** (put the name in
  `feedback_fa`), not random wrong values.
- Code snippets ≤ 12 lines, ASCII identifiers, no external libraries.

## 3. Bank size targets

MVP launch minimum per active domain: **6 published items**, at least one at each level 1–5.
Target for a comfortable bank: **10 per domain** (80 total) so a session is not forced to repeat
items across retakes and the staircase has choices at each level.

| domain | MVP min | target | interest items (fixed) |
|---|---|---|---|
| `core` | 8 (most used; always measured) | 14 | 2 |
| `design` | 6 | 10 | 2 |
| `algo` | 6 | 10 | 2 |
| `data_ai` | 6 | 10 | 2 |
| `systems` | 6 | 10 | 2 |
| `security` | 6 | 10 | 2 |
| `embedded` | 6 | 10 | 2 |
| `research` | 6 | 10 | 2 |
| **total** | **50** | **84** | **16** |

Phase 1 vertical slice only needs `core` (6) + one other domain (6) + 16 interest items.
Phase 3 completes the rest. The 8 concept questions already in the SE roadmap's `track.json`
can seed items for `core` and `design` after rewriting to 4 options, adding distractors and
feedback, and review.

## 4. Item-writing rules (the review rubric)

Every published item must pass all of these:

1. **One defensible key.** No second option can be argued correct.
2. **Four distinct options**; distractors are plausible and tied to real misconceptions, not
   jokes or obviously wrong values.
3. **No cueing:** the key is not systematically the longest or most detailed option; no
   "all of the above" / "none of the above"; no grammatical giveaway.
4. **Stem is self-contained** and in clear Persian; technical identifiers stay in Latin
   (`fetch`, `commit`, `SELECT`).
5. **Code items:** the code runs as written; the expected output is verified by actually running
   it; no undefined behaviour, locale, or version-dependent output.
6. **One concept per item**, tagged to a `topic_id` and a CS2023/SWEBOK reference.
7. **Feedback per option:** the correct one says why; each wrong one names the misconception.
8. **Hint** gives a direction, not the answer.
9. **Source / reference** present in `source`.
10. **Reviewer** checked it against this list and is recorded (`reviewer`, `reviewed_at`).

Warnings that need a second look: negative stems ("کدام نادرست است؟"), very long stems
(> 3 lines), numeric options that differ only by sign, "always/never" wording.

## 5. LLM-assisted drafting and review workflow

LLM drafts do **not** skip review (research 02 §5, 03). Flow:

```
concept + misconception seed
   → LLM draft (JSON matching the Items columns)
   → author imports as status=draft (author=llm-draft)
   → review: blind to authorship, checklist §4
        reject → rewrite or discard
        accept → status=reviewed, reviewer, reviewed_at
   → import batch → validator → status=published, bump bank_version
```

Drafting prompt skeleton (to be tested, not copied blindly):

> You write one Persian multiple-choice item for Iranian software-engineering students.
> Domain: `<domain>`. Topic: `<topic>` (CS2023: `<ref>`). Target difficulty: `<1-5>` — `<short
> ladder anchor>`. Concept to test: `<concept>`. Misconception to build one distractor around:
> `<misconception>`.
> Requirements: 4 options, exactly one correct; distractors plausible and each tied to a
> misconception; no "all/none of the above"; the correct option must not be the longest; code
> snippets ≤ 10 lines and verified by you; output a single JSON object with keys `prompt_fa`,
> `code`, `choices_fa` (array of 4), `answer_index` (0–3), `feedback_fa` (array of 4), `hint_fa`,
> `explanation_fa`. Do not add commentary.

Reviewer workflow to reduce automation bias:

- Reviewer sees the item text, **not** `author`. (In the Sheet, hide the `author` column in the
  review view.)
- Reviewer records reject reason categories (`ambiguous key`, `wrong key`, `weak distractor`,
  `unclear stem`, `translation`, `other`). During the pilot compare LLM-draft vs human-drafted
  reject rates per category.
- A second reviewer is required for `security` and `algo` level ≥ 4 items (high chance of a
  subtly wrong key).

## 6. Interest items guide

- Two per domain; 5-point liking scale; an "I don't know / haven't tried" option is excluded from
  the mean.
- Statements describe an **activity** ("دوست دارم …"), not a self-rating ("در این زمینه مهارت
  دارم").
- Keep each statement ≤ 15 Persian words; one idea; no jargon unless it is the thing being liked.
- Do not copy O*NET items (licence and content mismatch). Write SE-specific statements.
- Example set per domain (draft, to be reviewed):

| domain | example statement |
|---|---|
| `core` | «ساختن یک پروژهٔ کوچک را از صفر تا اجرا دوست دارم.» |
| `design` | «دوست دارم تصمیم بگیرم یک قابلیت چه شکلی باشد تا کاربر راحت‌تر باشد.» |
| `algo` | «دوست دارم برای یک مسئله راه‌حلی پیدا کنم که سریع‌تر از راه‌حل ساده کار کند.» |
| `data_ai` | «دوست دارم از یک مجموعه‌دادهٔ واقعی یک نتیجهٔ قابل‌استفاده دربیاورم.» |
| `systems` | «دوست دارم بفهمم یک درخواست شبکه از لحظهٔ ارسال تا پاسخ چه مسیری طی می‌کند.» |
| `security` | «دوست دارم دنبال حفره‌های امنیتی در یک وب‌اپ بگردم.» |
| `embedded` | «دوست دارم کدی بنویسم که یک حسگر واقعی را بخواند و چراغ یا موتور را کنترل کند.» |
| `research` | «دوست دارم یک مقالهٔ علمی بخوانم و خلاصه‌اش را برای دیگران بنویسم.» |

## 7. Starter projects (one per domain, for the report)

2–4 hours, no account or paid service needed:

- `core` — a CLI tool that reads a CSV and prints a summary, with tests and a README.
- `design` — redesign one form in a real site and write a 1-page trade-off note.
- `algo` — implement two solutions to the same problem and compare their operation counts.
- `data_ai` — load a small open CSV into SQLite, write 3 queries, one chart.
- `systems` — trace a real request with `curl -v` and explain each header; write notes.
- `security` — audit a small open-source web app's routes for 3 common auth mistakes.
- `embedded` — read a sensor (real or simulated) and log values with timestamps.
- `research` — read one abstract, write a 200-word summary and two questions.

(These are report suggestions; each is reviewed once with the rest of the content.)

## 8. Validation gates before publishing a bank version

- [ ] `scripts/check-items` passes all 12 rules in `data-model.md` §5 with zero errors.
- [ ] Per active domain: ≥ 6 published items, levels 1–5 all represented.
- [ ] 16 active interest items (2 per domain), none duplicates.
- [ ] Every published item has `reviewer`, `reviewed_at`, `source`.
- [ ] Report copy reviewed for honesty language (no "placement", no single %).
- [ ] `Config.bank_version` bumped; a backup copy of the Sheet saved.
