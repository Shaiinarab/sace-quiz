# Research 02 — Measuring interest and skill honestly

**Question:** with a small item bank and a Google-Sheets-sized budget, what can we measure
credibly, and what must we not claim?

**Access date: 2026-12-31.**

## 1. Two different constructs

- **Interest** is a self-report: what a person likes or is drawn to. It is measured with
  agreement/liking items, not right/wrong answers.
- **Skill** is demonstrated performance on tasks. It needs items with verifiable answers and a
  selection rule that targets the learner's current level.

They can disagree — a student may love systems programming but have weak systems knowledge, or be
strong at theory while preferring product work. That disagreement is exactly the useful signal
("interested but not yet skilled → start here", "skilled but not interested → possible surprise
strength"). **They must not be summed into one number.** Decision D-002.

## 2. Interest: RIASEC / O*NET Interest Profiler

The O*NET Interest Profiler is the standard free instrument:

- Based on **Holland's RIASEC** model (Realistic, Investigative, Artistic, Social, Enterprising,
  Conventional).
- **Mini-IP: 30 items** (5 per RIASEC area); **Short Form: 60 items** (10 per area).
- **5-point scale** from "Strongly dislike" (0) to "Strongly like" (4); scale scores sum to
  **0–20** (Mini) or **0–40** (Short).
- Free to use under the O*NET Career Exploration Tools Content License.
  Sources: [O*NET Interest Profiler](https://www.onetcenter.org/IP.html),
  [O*NET IP Manual (PDF)](https://www.onetcenter.org/dl_files/IP_Manual.pdf).

Validity cautions from later studies:

- Four RIASEC inventories correlate strongly with each other, **yet often disagree on a person's
  high-point code** — the top category — so one inventory's top-3 should be read as a prompt, not
  a verdict (Chu et al., 2022, *Journal of Career Assessment*,
  [10.1177/10690727221081554](https://doi.org/10.1177/10690727221081554)).
- The structural (six-factor) validity of the O*NET-IP Short Form was questioned in a college
  sample; the hypothesised model fit poorly without modifications (Warlick et al., 2018,
  [10.1177/1069072717714544](https://doi.org/10.1177/1069072717714544)).

**Design implications**

- Write **our own** activity-liking items for software-engineering domains; do not copy O*NET
  items or claim to be the O*NET IP.
- **2–4 items per domain** is enough for an MVP "what do you enjoy" prompt. Report the top 2–3
  areas and show the score for every domain as a bar, not one label.
- Keep a separate **familiarity flag** ("have you studied or built this?") so "never tried it"
  is not misread as "dislike it".
- Never call the result a personality type or a career recommendation.

## 3. Skill: concept inventories and a curriculum blueprint

Validated CS concept inventories exist — e.g. **SCS1** (27 questions, 9 concepts), BDSI for data
structures, the DLCI for digital logic, DPCI for dynamic programming, PIKA for pre-CS1 — and they
are built with misconception analysis, think-aloud interviews, and statistical validation (see
[Taking Stock of Concept Inventories in Computing Education](https://doi.org/10.1145/3568813.3600120),
*ACM TOCE* 2023; [SCS1 content sub-scales](https://doi.org/10.1145/3631802.3631828), Koli Calling
2023; [PIKA](https://doi.org/10.1145/3858344), *ACM TOCE* 2026;
[DPCI](https://doi.org/10.1145/3641554.3701918), SIGCSE 2025). They are research instruments,
not a placement test for an arbitrary curriculum.

What we can borrow cheaply:

- **Misconception-grounded distractors.** Each wrong option corresponds to a real, named
  misconception; choosing it yields a specific, useful feedback line.
- **Code-tracing and output-prediction items** over "what is X?" definition recall. They are
  harder to guess and reveal whether the learner can actually execute the concept.
- **A public blueprint** so the bank is balanced and auditable: map items to **CS2023 knowledge
  areas** ([csed.acm.org/knowledge-areas](https://csed.acm.org/knowledge-areas/)) and, for
  software engineering, its units ([csed.acm.org/se-cs-core](https://csed.acm.org/se-cs-core))
  plus **SWEBOK v4**'s 18 knowledge areas
  ([SWEBOK v4](https://ieeecs-media.computer.org/media/education/swebok/swebok-v4.pdf)).

**Design implications**

- Do not call our quiz a "concept inventory" or "validated". It is an item bank built to follow
  good item-writing practice, reviewed by humans, and calibrated later from real responses.
- Prefer one item type for MVP: 4-option multiple choice (including code-trace/output questions),
  all machine-scorable, all with a reviewed key.

## 4. Adaptive item selection: staircase, Elo, IRT

Three families, cheapest first:

| Method | What it needs | Evidence | Fit for us |
|---|---|---|---|
| **Staircase / binary search** | nothing beyond author difficulty labels | Binary-search CAT cut test length up to ~88% but accuracy dropped (r ≈ .83) (Ebenbeck et al., 2024, *JCAL*, [10.1111/jcal.13074](https://doi.org/10.1111/jcal.13074)) | **MVP:** start medium, step up after correct, down after wrong |
| **Elo** | one rating per item and learner; updated per answer | Simple, robust, effective for adaptive educational systems (Pelánek, 2016, [10.1016/j.compedu.2016.03.017](https://doi.org/10.1016/j.compedu.2016.03.017)) | **MVP+1:** replace the fixed ±1 step with an Elo update |
| **IRT / CAT** | a calibrated bank (hundreds of responses per item), 2PL/3PL item parameters | Estimation-based CAT cut length ~40% while keeping r ≈ .96 (Ebenbeck et al. 2024) | **Later:** only after the pilot gives us response data |

Two practical facts:

- **Item-difficulty estimates need data.** Simple estimators (proportion correct, Elo) approach
  IRT-based difficulty accuracy only around **200–250 learners**; experts' a-priori labels are
  weak on their own (Wauters et al., 2012, *Computers & Education*,
  [10.1016/j.compedu.2011.11.020](https://doi.org/10.1016/j.compedu.2011.11.020)).
- **Small banks are normal early.** Adaptive systems in practice run on pools of roughly 30–130
  items (Ebenbeck et al. 2024); a 40–80 item bank gives a useful snapshot, not a precise score.

**Design implications**

- MVP: staircase with a coverage rule (see `docs/design/mechanism.md`), **10–12 skill items**,
  8 domains, score reported as **bands with item counts**.
- Every answer is logged, so item difficulty can be recalibrated from the pilot; this is why the
  architecture stores per-answer rows, not just totals.
- Report a **confidence label** based on how many items were answered in that domain
  (1–2 = low, 3–4 = medium, 5+ = higher). Never show a precise ability percentage from 1–2 items.

## 5. LLM item quality — the evidence

| Finding | Source |
|---|---|
| 55 of 150 LLM-generated MCQs (**37%**) had at least one validity flaw; the most common were ambiguous correct answers, implausible distractors, and two correct options | *SN Computer Science* 2024, [10.1007/s42979-024-02963-6](https://doi.org/10.1007/s42979-024-02963-6) |
| Review of 31 studies: item error rates from **<1% to 45%** (median ~10%); AI-authored items are easier, with fewer functioning distractors; "current evidence does not yet support unsupervised use in summative assessment" | *Postgraduate Medical Journal* 2026, [10.1093/postmj/qgag057](https://doi.org/10.1093/postmj/qgag057) |
| AI-augmented items were significantly easier and had more non-functioning distractors even after expert review | *BMC Medical Education* 2026, [10.1186/s12909-026-10082-4](https://doi.org/10.1186/s12909-026-10082-4) |
| Teachers reviewing AI drafts **accepted more flaws** than in expert-only review (automation bias) — surface fluency hid defects | *Frontiers in Computer Science* 2026, [10.3389/fcomp.2026.1831250](https://doi.org/10.3389/fcomp.2026.1831250) |
| LLM-predicted item difficulty correlates weakly with expert difficulty (κ = 0.06) | *BMC Research Notes* 2026, [10.1186/s13104-026-07683-z](https://doi.org/10.1186/s13104-026-07683-z) |

LLM grading of short answers: agreement is decent at the extremes (clear pass/fail) and weaker on
mid-quality responses; agreement declines as cognitive complexity rises (e.g. BEA 2026,
[aclanthology.org/2026.bea-1.29](https://aclanthology.org/2026.bea-1.29); *JCAL* 2026,
[10.1002/jcal.70160](https://doi.org/10.1002/jcal.70160): QWK 0.585–0.640). Some studies report
high correlation with human scores (ROARs, *IJAIED* 2024,
[10.1007/s40593-024-00431-z](https://doi.org/10.1007/s40593-024-00431-z): QWK 0.91; *Information*
2026, [10.3390/info17050505](https://doi.org/10.3390/info17050505): r up to 0.98, 55% exact
agreement), but results are heterogeneous and models are lenient on poor answers.

**Design implications (hard rules)**

1. LLM drafts items; **a named human reviewer** approves every published item (`status=reviewed`,
   `reviewed_by`, `reviewed_at`).
2. Review with a **rubric**, not by vibe: single defensible key, 3 plausible distractors each tied
   to a misconception, no cueing, no "all of the above", code outputs checked by running the code.
3. During review, **hide who wrote it** (human vs AI) to reduce automation bias, and compare
   rejection rates.
4. Do not use an LLM to predict difficulty category for the blueprint; label by the ladder in
   `content-blueprint.md`, then recalibrate from pilot responses.
5. Runtime LLM grading is not part of MVP; short-answer scoring stays human or is left out.

## 6. Reporting principles

- Say what the quiz is: **"low-stakes self-discovery snapshot, not a certified placement exam,
  based on N items."** Same honesty rule as `mathquiz`.
- Show **per-domain** results, with the number of items answered in each, not one overall
  percentage.
- **Skipped items are excluded** from scoring and flagged as low evidence — never counted wrong.
- Show **both axes** (interest and skill), including the 2×2 combinations.
- Give **one concrete next step**, not a verdict on the student's future.

## References (all accessed 2026-12-31)

- O*NET Interest Profiler: https://www.onetcenter.org/IP.html ; manual:
  https://www.onetcenter.org/dl_files/IP_Manual.pdf
- Chu et al. 2022: https://doi.org/10.1177/10690727221081554
- Warlick et al. 2018: https://doi.org/10.1177/1069072717714544
- Ebenbeck et al. 2024: https://doi.org/10.1111/jcal.13074
- Pelánek 2016: https://doi.org/10.1016/j.compedu.2016.03.017
- Wauters et al. 2012: https://doi.org/10.1016/j.compedu.2011.11.020
- CS concept-inventory review: https://doi.org/10.1145/3568813.3600120
- SCS1 sub-scales: https://doi.org/10.1145/3631802.3631828
- PIKA: https://doi.org/10.1145/3858344 ; DPCI: https://doi.org/10.1145/3641554.3701918
- CS2023 knowledge areas: https://csed.acm.org/knowledge-areas/ ; SE core:
  https://csed.acm.org/se-cs-core/
- SWEBOK v4: https://ieeecs-media.computer.org/media/education/swebok/swebok-v4.pdf
- LLM MCQ flaw study: https://doi.org/10.1007/s42979-024-02963-6
- LLM item review: https://doi.org/10.1093/postmj/qgag057
- AI-augmented items: https://doi.org/10.1186/s12909-026-10082-4
- Automation bias in item review: https://doi.org/10.3389/fcomp.2026.1831250
- Difficulty prediction: https://doi.org/10.1186/s13104-026-07683-z
- LLM short-answer grading: https://aclanthology.org/2026.bea-1.29 ;
  https://doi.org/10.1002/jcal.70160 ; https://doi.org/10.1007/s40593-024-00431-z ;
  https://doi.org/10.3390/info17050505
