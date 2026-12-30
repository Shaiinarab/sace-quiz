# Design — the two-axis mechanism

**Status:** proposed for MVP. Every number here is a starting setting in `Config`, not a law.

## 1. Goal and non-goals

**Goal.** In ≤ 20 minutes on a phone, give a software-engineering student (undergrad year 1 →
master's entry) a useful, honest snapshot of:

- what they **enjoy** across 8 SE domains (interest), and
- what they can **currently do** in 3 of them (skill, 12 adaptive items),

and turn the pair into concrete next steps: a SACE roadmap stage and one small project.

**Non-goals.**

- Not a placement test, prerequisite check, or graded assessment.
- Not a validated psychometric instrument; it is not a concept inventory.
- Not a single "you are 73% software engineer" score.
- No runtime LLM in the MVP (see research 03).

## 2. The 8 domains

| id | English | فارسی | One-line scope | SACE roadmap(s) |
|---|---|---|---|---|
| `core` | Programming & SE practice | برنامه‌نویسی و پایه‌های مهندسی نرم‌افزار | code reading/tracing, data structures, Git, tests, debugging, build/CI basics | `software-engineering` |
| `design` | Design, product & HCI | طراحی نرم‌افزار، محصول و تعامل | requirements, architecture, UX, trade-offs, quality | `software-engineering` |
| `algo` | Algorithms & theory | الگوریتم‌ها و مبانی نظری | complexity, algorithms, discrete math, logic, PL basics | `software-engineering`, `zand-researcher` |
| `data_ai` | Data & AI | داده و هوش مصنوعی | SQL/DB design, data pipelines, ML basics, evaluation | `data`, `ai-roadmap` |
| `systems` | Systems & infrastructure | سیستم‌ها و زیرساخت | OS, processes/threads, networking, Linux, cloud, DevOps | `linux-roadmap`, `networking-roadmap`, `cloud-roadmap` |
| `security` | Security & privacy | امنیت و حریم خصوصی | web/app security, auth, crypto basics, privacy | `special-ops-roadmap`, `ctf-roadmap` |
| `embedded` | Embedded & robotics | سیستم‌های نهفته و رباتیک | C/low-level, microcontrollers, sensors, RTOS/IoT | `iot-robotics-roadmap`, `hardware-prototyping-roadmap` |
| `research` | Research, open source & communication | پژوهش، متن‌باز و ارتباطات | reading papers, writing, documenting, OSS collaboration, ethics | `zand-researcher` |

Crosswalk to CS2023 / SWEBOK v4: `content-blueprint.md`.

## 3. Session flow

```
[0] Intake (≈45 s)
      degree/year · courses or experience checkboxes · goal (1 choice) · consent
[1] Interest (≈3 min)
      16 activity-liking items (2 per domain), 5-point scale
      → top 2 interest domains (ties shown) + core  = the 3 domains tested in [2]
      → 2 familiarity questions (one per non-core selected domain)
[2] Skill diagnostic (≈8–10 min)
      12 multiple-choice items: 4 per selected domain, adaptive staircase
      skip allowed
[3] Report (on screen, saveable to Sheet)
      interest profile · skill bands · 2×2 cross-tab · next steps · caveats
```

Total median target: **12–15 min**; hard cap 12 skill + 16 interest items.

### 3.1 Intake

Fields: degree (`undergrad`, `master`), year (`1..4`, `master`), prior exposure
(multi-select: none / programming course / data structures / databases / networks / security /
AI / embedded / research — optional), goal (`choose a roadmap`, `self-check`, `pick a project`),
consent checkbox (data stored for the association's aggregate analysis; optional contact field
for follow-up, empty by default). No name or email required.

If logged in? Not needed: access `ANYONE_ANONYMOUS`. The app generates a random `session_id` and
a short `report_code` (e.g. 8 base32 chars) to retrieve the report later.

### 3.2 Interest axis

- **Items:** 16 statements, 2 per domain, e.g. `core`: *"ساختن یک پروژهٔ کوچک را از صفر تا اجرا
  دوست دارم"*; `systems`: *"دوست دارم بفهمم یک درخواست شبکه از لحظهٔ ارسال تا پاسخ چه مسیری
  طی می‌کند"*; `security`: *"دوست دارم دنبال حفره‌های امنیتی در یک وب‌اپ بگردم"*; `research`:
  *"دوست دارم یک مقالهٔ علمی بخوانم و خلاصه‌اش را برای دیگران بنویسم"*. All interest items are
  new (not copied from O*NET — see research 02 §2).
- **Scale:** 1 = خیلی دوست ندارم … 5 = خیلی دوست دارم; plus `?` (نمی‌دانم / امتحان نکرده‌ام)
  which is excluded from the mean and does not count as dislike.
- **Score:** `interest[d] = mean of non-? answers in domain d` (1.0–5.0). Show 1 decimal and the
  per-domain bar for all 8; never hide the other domains.
- **Top interests:** sort by `interest[d]`. Selection for skill:
  `core` is always tested; then the highest-scoring domains excluding `core` until 2 are chosen.
  **Ties / near-ties (within 0.5)** are shown as "also close: …" in the report and the choice
  of one tied domain is marked as arbitrary in the stored data.
- **Familiarity (asked only for the 2 non-core selected domains):**
  `0 = تا حالا امتحان نکرده‌ام`, `1 = کمی`, `2 = پروژه/درس داشته‌ام`. Used in report wording
  ("interest high, exposure low → try it before judging").

Persian UI text is the primary copy; an English toggle is a later option.

### 3.3 Skill axis

**Item type (MVP):** single-answer 4-option multiple choice. Includes code-trace / output
prediction items. Every option maps to a feedback tag (misconception) or `correct`.

**Domains measured:** always `core` + the top 2 interest domains (excluding `core`) = 3 domains.
Domains not tested show **"اندازه‌گیری نشد — در یک آزمون دیگر می‌توانید بسنجید."**
(Not measured.) Never impute a skill band for an untested domain.

**Item budget:** 4 items **served** per domain, **12 total** (config `items_per_domain = 4`).
Skipped items are logged but excluded from the score and from the `n` used for confidence; a skip
still consumes one of the 4 served slots and leaves the staircase target unchanged (so nobody can
skip forever to farm easier items).

**Difficulty ladder:** 1–5 (`content-blueprint.md` defines anchors).

**Per-domain staircase (starting target = 2):**

1. `target[d] = 2` at the start of domain d's first item.
2. The next item in domain d is the unused published item with difficulty closest to
   `min(target[d], 5)`; ties are broken by a stable hash of `session_id + item_id` (so no write
   is needed for exposure counts; exposures are computed later from `Answers`). If target = 6,
   use difficulty 5. If no unused item exists at that difficulty, use the nearest difficulty; if
   the domain has no unused items, fill from `core`.
3. After an answer:
   - correct → `target[d] += 1` (clamp 0..6; 6 only after a correct answer at difficulty 5),
   - wrong → `target[d] -= 1` (min 1),
   - skipped → unchanged.
4. Record `difficulty`, `correct`, `target_after`, `time_ms` for every item in `Answers`.

**Band rule (session estimate):**

```
best_correct[d] = max difficulty of a correctly answered item in domain d (none → 0)

0  → Foundation  (پایه)
1  → Foundation
2  → Developing  (در حال شکل‌گیری)
3  → Working     (کاربردی)
4  → Strong      (قوی)
5  → Advanced    (پیشرفته)
```

**Confidence label** from answered items: `n = 1–2 → کم (low)`, `3–4 → متوسط (medium)`,
`≥5 → نسبتاً خوب (higher)`. In the MVP every domain has ≤4 items, so every band is
**low–medium confidence**; the report says so.

Why this is honest: a band comes from at most four answers. It says "in this session you solved a
level-4 trace item and missed twice at level 4" — not "your ability is 4.2".

**Why staircase starts at 2, not 3:** level 2 is the first true undergrad baseline and a wrong
answer there must be able to yield Foundation, not a falsely generous band. Stronger students reach
level 4–5 in the same four items because each correct answer raises the target by one.

**Logging for later calibration:** the answer rows (`session_id, item_id, difficulty, correct,
time_ms, target_before/after`) enable difficulty recalibration and the later switch to Elo
(`research 02 §4`).

### 3.4 When the bank is incomplete

- Every domain needs **≥ 6 published items, at least one at each difficulty 1–5** before launch
  (validator rule; see `data-model.md`). If a domain still runs short during a session, take
  unused items from other measured domains in round-robin; the report marks each domain's `n`
  honestly.
- If an item has missing translations, only the Persian prompt is shown; no mixed-language stem.

## 4. The report

One screen (printable/PDF-friendly), **Persian, RTL**:

1. **Header + honesty line:**
   «این یک تصویر کم‌خطر و خودشناسانه است، نه آزمون تعیین سطح یا مدرک. بر پایهٔ N پرسش در این
   جلسه.»
2. **Interest profile:** 8 bars (1–5), top 2 highlighted, `?` count shown, near-ties listed.
3. **Skill (3 measured domains):** band label, `k` of `n` correct, difficulty reached,
   confidence label, the domain's **best-correct** and **weakest spot** from feedback tags.
4. **Cross-tab (2×2):**

   | | Skill low (Foundation/Developing) | Skill working or higher |
   |---|---|---|
   | **Interest high** | «کنجکاوی، بدون تجربهٔ کافی → اول یک پروژهٔ کوچک» | «مسیر طبیعی تو → عمیق‌تر شو» |
   | **Interest not high** | «فعلاً اولویت نیست» | «نقطهٔ قوت پنهان → شاید ارزش امتحان کردن دارد» |

5. **Next steps:** for each of the top 2 interest domains:
   - one SACE roadmap + a suggested stage (from the stage table in `content-blueprint.md`),
   - one 2–4 hour starter project,
   - if interest is high and exposure is 0, a "try before deciding" note.
6. **What this does not say:** not a placement result; untested domains are not weak; one session
   is a snapshot.
7. **Share/keep:** `report_code`; optional "save a copy" button (browser print) and opt-in contact
   field. No email sending in MVP.

## 5. Privacy and data

- Store `session_id`, `report_code`, timestamps, intake fields (degree/year/goal/exposure),
  answers, scores, bank version. No IP, no user agent, no name/email unless the optional contact
  field is filled.
- Store consent as `consent_at`; a session without consent is not saved (the report still shows
  locally).
- Contact, if provided, lives only in the `Sessions` sheet and is not shown in aggregates;
  document retention (e.g. delete after the academic term) in the Sheet description before pilot.
- Aggregates shared publicly must be k ≥ 5 per cell to avoid re-identification (a small cohort
  makes free-text + degree/year identifying).

## 6. Failure modes to design against

| Failure | Mitigation |
|---|---|
| First item too hard → quit | Start at difficulty 2; friendly intro line; skip always available |
| Guessing inflates band | 4 options, code-trace items; band labelled as session estimate; confidence shown |
| Student tries to game (see answer key) | Keys never sent before submission; item bank is public content anyway — this is not a proctored test |
| Ties in interest | Show tied areas; selection is deterministic by id and flagged |
| Untested domain read as "weak" | Explicit "اندازه‌گیری نشد" + report caveat |
| Persian + code blocks break layout | Code in LTR `<pre dir="ltr">` inside RTL text; test on mobile (open check in plan) |
| Slow mobile network | Single page load, no per-answer requests; very small payload (< 350 KB) |
| Duplicate submits / retakes | `report_code` per session; allow retakes; coordinator dedupes by `degree` + `year` + `session_id` only, not identity |

## 7. What would make us change the mechanism

- Pilot shows ≥ 25% of learners skip > 2 items or abandon before the report → shorten to
  2 items/domain and 3 domains.
- Pilot item statistics show many non-functioning distractors or too-easy items → revise items
  before scaling.
- After ~200–500 responses, replace staircase with Elo and recalibrate difficulty; bands stay
  the same for learners.
