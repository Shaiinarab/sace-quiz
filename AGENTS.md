# AGENTS.md — quizz repo

## What this repo is

A two-axis (interest + skill) diagnostic quiz for software-engineering students: static Persian
RTL SPA (`web/`) + shared pure engine (`src/engine.js`) + minimal Cloudflare Worker/D1 API
(`worker/`) + JSON content bank (`content/`). Research and design docs live in `docs/`.

**Status:** working locally (21 tests pass, local browser E2E verified). Not deployed yet; no
remote. Content is a pilot bank of LLM-drafted items (`status: "draft"`, `pilot_mode: true`).

## Rules

- **No invented facts, numbers, links, or quotes.** Every factual claim in `docs/research/` cites
  a URL and an access date, or is marked `OPEN:` with the evidence needed.
- **Do not claim validity we do not have.** The quiz is a low-stakes self-discovery snapshot.
  Never write "placement test", "validated diagnostic", or a precise ability score.
- **Interest ≠ skill.** Never merge them into one score. Self-report interest and adaptive
  performance items stay separate, and the report shows both.
- **LLM output is a draft, never an answer key.** Every published item needs a human reviewer
  recorded (`status: "reviewed"`/`"published"`, `reviewer`, `reviewed_at`); the validator enforces
  it. Pilot draft items are allowed only while `pilot_mode` is true and the UI warns.
- **No secrets in this repo.** Tokens go in env vars or GitHub repo secrets.
- **Learner-facing text is Persian + RTL.** Maintainer docs are English. Code blocks and Latin
  identifiers need LTR isolation inside RTL text (`dir="ltr"` on code and non-Arabic choices).
- **Never hard-delete.** Move removed files to `_archive/` with a note in `_archive/README.md`.
- **Server grades, never trusts the client.** Any API change must keep `replayAnswers` validation
  and idempotency by `sessionId`.
- **Zero npm dependencies by design.** Tests use `node --test`, build/validation use plain Node
  scripts. Don't add packages without a clear need; `wrangler`/`vercel` run via `npx --yes`.
- **Don't change scoring constants or the deterministic selection** (`src/engine.js`) without
  updating tests and the mechanism doc.

## Layout

| Path | Content |
|---|---|
| `src/engine.js` | Pure scoring, adaptive selection, report build, replay validation (shared by web + Worker) |
| `src/bank.js` | Loads `content/` JSON for Node/Worker |
| `web/` | `index.html`, `styles.css`, `app.js` — SPA stages: intake → interest → familiarity → adaptive skill → report |
| `content/` | `config.json`, `domains.json`, `interest-items.json`, `items/<domain>.json` (8 domains × 6 items) |
| `worker/` | `src/index.js`, `wrangler.jsonc`, `migrations/0001_init.sql` |
| `scripts/` | `check-content.mjs`, `build-web.mjs`, `serve.mjs` |
| `test/` | `engine.test.mjs`, `content.test.mjs`, `worker.test.mjs` (fake D1) |
| `.github/workflows/` | `ci.yml`, `deploy-web.yml`, `deploy-worker.yml` |
| `docs/` | Research, design, plans, decisions |
| `templates/` | CSV headers from the earlier Google Sheets plan |

## Check

```bash
npm run check   # content validator + node --test test/*.test.mjs
npm run build   # dist/ (apiBase from QUIZ_API_BASE, default empty = local-only reports)
```

For UI changes, run `npm run build && npm run serve` and exercise the flow in a browser
(`http://127.0.0.1:4173`; localhost needs `NO_PROXY=127.0.0.1,localhost` in this workspace).
Prefer a real browser run to prove a UI claim.

## Deploy (ask before pushing/deploying)

- Vercel: `vercel.json` at repo root, secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
- Worker: create D1 `quizz-db`, put its `database_id` in `worker/wrangler.jsonc`, secrets
  `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; optional `QUIZ_API_URL` smoke test.
- Set `ALLOWED_ORIGIN` in `worker/wrangler.jsonc` to the site origin (not `*`) before launch.
- Full steps: `docs/plan/fast-plan.md`.

## Boundaries

- Do not touch `../association/` or `../technofan/` from this repo's tasks unless the task says so.
- No student PII, no real participant data in git.
- Iran: Vercel/workers.dev reachability is untested from the target network; `dist/` can be served
  from GitHub Pages as a fallback.
