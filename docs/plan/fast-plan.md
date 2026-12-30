# Fast-track plan — ship the quiz with Vercel + Cloudflare Worker

Date: 2026-12-31. Supersedes the Google Sheets + Apps Script path in `mvp-plan.md` for delivery.
Mechanism (`docs/design/mechanism.md`) and item blueprint (`docs/design/content-blueprint.md`)
still apply.

## 0. Goal and shape

Ship a working Persian/RTL two-axis quiz fast, with no server to babysit and no Google dependency:

```
student phone ──► Vercel static SPA (web/ → dist/)
                     │  loads content/bank.json
                     │  runs src/engine.js locally for instant interaction
                     └─► Cloudflare Worker /api/sessions ─► D1 (sessions, answers)
                                 Worker re-grades with the same src/engine.js
```

- **No account / login.** Anonymous session id generated in the browser (`crypto.randomUUID`).
- **API is optional.** `window.QUIZ_CONFIG.apiBase` is baked at build time from `QUIZ_API_BASE`;
  empty = report computed and shown locally, save box says server saving is off.
- **One engine, two sides.** `src/engine.js` is pure and shared: the Worker rejects any submission
  whose item order does not match a deterministic replay or whose answer count is wrong.
- **Content in git.** `content/items/<domain>.json` etc., validated in CI; no Sheets.

## 1. What exists now (verified 2026-12-31)

| Area | State | Evidence |
|---|---|---|
| Engine + report | Done | `src/engine.js`; 11 engine tests pass |
| Content bank | 8 domains, 16 interest items, 48 skill items, all draft/pilot | `content/`; `scripts/check-content.mjs` OK, content test passes |
| Learner SPA | Full flow: intake → interest (16) → familiarity (top 2) → adaptive skill (12) → report, save box, retry, print/PDF | Local Chrome run at 390×844: 16 interest answered, hint shown, 1 skip, report renders 8 bars / 3 skill cards / 3 next steps, no console errors, no horizontal overflow |
| Worker API | `/health`, `POST /api/sessions`, `GET /api/reports/:code`, validation, idempotency, tamper rejection, CORS | 9 Worker tests pass with a fake D1 |
| Build | `npm run build` → `dist/` (6 files, ~120 KB, no deps) | built, served, exercised |
| CI/CD | `ci.yml`, `deploy-web.yml`, `deploy-worker.yml` (deploy steps skip with a notice when secrets missing) | files written; first run happens on push |
| Deploy | **Not done** | needs user go-ahead + GitHub repo + Cloudflare token; Vercel token is available locally |

Checks run: `npm run check` (21/21 tests), `npm run build`, local browser E2E (see screenshots
kept in the session temp dir, not committed).

## 2. Steps to go live (in order, small)

1. **Approve & create repo** (user): confirm name (`quizz` vs `sace-quiz`) and visibility.
   `gh repo create Shaiinarab/<name> --public --source . --push` (only after the user says yes).
   CI runs; deploy jobs skip their deploy step cleanly.
2. **Create Cloudflare D1 and get credentials** (blocked on user):
   - User creates a Cloudflare API token with *Workers Scripts: Edit*, *D1: Edit*,
     *Account Settings: Read* and copies the account id.
   - `npx wrangler@4 d1 create quizz-db` → paste the `database_id` into `worker/wrangler.jsonc`.
   - Add GitHub repo secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
   - Push → `deploy-worker.yml` applies migrations, deploys, and smoke-tests
     `vars.QUIZ_API_URL/health`.
   - Set `ALLOWED_ORIGIN` in `wrangler.jsonc` to the Vercel URL and redeploy.
3. **Create the Vercel project** (Vercel token already valid locally as `VERCEL_API_KEY`, team
   `team_MaDpAnjXASUmbTjpP7sJYN5W`):
   - `vercel link` / API create project with `buildCommand: npm run build`,
     `outputDirectory: dist`, root directory = repo root.
   - Add repo secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; add repo variable
     `QUIZ_API_BASE=https://quizz-api.<account>.workers.dev`.
   - Push → `deploy-web.yml` deploys to production.
4. **Smoke test live**: open the Vercel URL on a phone, run the flow, confirm a report code
   appears and `GET /api/reports/<code>` returns it. Record Iran reachability (Q-011).
5. **Content review pass** (parallel, the real bottleneck): 48 draft items need a human reviewer;
   28 are flagged by the validator because the correct option is >1.25× longer than distractors
   (a cue that biases the skill axis). Fix wording, set `status: "reviewed"`, add `reviewer` and
   `reviewed_at`; only then set `pilot_mode: false` and drop the pilot warning.
6. **Pilot** with 10–20 students, then re-check bands/confidence and item stats.

## 3. Decisions made to save time

- No framework/build tool, no npm deps, no lockfile: plain modules + Node scripts. Faster to
  ship, nothing to patch, works on GitHub Pages too.
- Worker is optional at runtime instead of a hard dependency: the quiz still works if the API is
  down or blocked, and the report page says so.
- Grading stays server-side via replay, so the client can stay simple without trusting a score.
- Deploy workflows are safe to merge before credentials exist (skip + notice, like `sace-api`).

## 4. Risks / what is not verified

| Risk | Status | Mitigation |
|---|---|---|
| Vercel or `workers.dev` unreachable from Iran | untested | `dist/` is portable: GitHub Pages fallback (pattern from `mathquiz`/`hub`), Worker stays on workers.dev or a custom domain |
| Worker/D1 not exercised against real Cloudflare yet | only fake-D1 tests | `wrangler deploy --dry-run` not run locally (npm install of wrangler timed out); the deploy workflow runs on first push and smoke-tests `/health` |
| Draft item quality (cueing, ambiguity) | known, 28 warnings | human review pass before pilot claims; pilot warning shown in UI |
| `ALLOWED_ORIGIN: "*"` default | open | set to the site origin before launch |
| Report code collision | handled by retry loop on insert (unique index) | covered by schema; not stress-tested |

## 5. Done checklist

- [x] Engine, content, SPA, Worker, tests, build, CI/workflows written
- [x] `npm run check` green (21/21), `npm run build` green
- [x] Local browser run of the full flow (no console errors)
- [ ] GitHub repo created and pushed (needs approval)
- [ ] D1 created, Worker deployed, `/health` healthy
- [ ] Vercel project deployed, `QUIZ_API_BASE` set, live save + report lookup verified
- [ ] Iran reachability recorded
- [ ] 48 items human-reviewed; `pilot_mode: false`
