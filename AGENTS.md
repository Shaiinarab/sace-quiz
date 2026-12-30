# AGENTS.md — quizz repo

## What this repo is

Research + design documentation for a two-axis (interest + skill) diagnostic quiz for
software-engineering students. **Docs-only today.** No product code, no data, no keys.

## Rules

- **No invented facts, numbers, links, or quotes.** Every factual claim in `docs/research/` cites
  a URL and an access date, or is marked `OPEN:` with the evidence needed.
- **Do not claim validity we do not have.** The quiz is a low-stakes self-discovery snapshot.
  Never write "placement test", "validated diagnostic", or a precise ability score.
- **Interest ≠ skill.** Never merge them into one score. Self-report interest and adaptive
  performance items stay separate, and the report shows both.
- **LLM output is a draft, never an answer key.** Every published item needs a human reviewer
  recorded in the item row. See `docs/research/03-llm-options-and-risks.md`.
- **No secrets in this repo.** No API keys, no `.clasp.json`, no student data. Keys go in Apps
  Script Script Properties or an env file that is gitignored.
- **Learner-facing text is Persian + RTL.** Maintainer docs are English. Code blocks and Latin
  identifiers need LTR isolation inside RTL text.
- **Never hard-delete.** Move removed docs to `_archive/` with a note in `_archive/README.md`.
- **Cite the source of limits.** Google quota numbers change. Re-check the official page before
  relying on a number; update the access date in the doc.

## Layout

| Path | Content |
|---|---|
| `README.md` | Verdict on the stack and reading order |
| `docs/research/` | Evidence notes (Google stack, quiz science, LLM, prior art) |
| `docs/design/` | Mechanism, architecture, data model, content blueprint |
| `docs/plan/` | MVP phases, effort, risks |
| `docs/decisions.md` | Decision log + open questions |
| `templates/` | CSV headers for the Google Sheet tabs |

## Verify (docs-only change)

- Every new factual claim has a URL + access date or `OPEN:`.
- Every relative link in `README.md` resolves to a file in this repo.
- The decision log reflects any changed design choice.

When code lands, add a structural validator (like `mathquiz/scripts/check-data.mjs`) and a
`npm run check` that runs it; do not trust hand-edited Sheets.

## Boundaries

- Do not touch `../association/` or `../technofan/` from this repo's tasks unless the task says so.
- No student PII, no real participant data in git.
- Iran: test Google access from the target network before promising a deployment date.
