# Archive

Files kept for reference. Do not edit them in place; port code out if needed.

## `cloudflare-vercel/` (archived 2027-01-01)

The first implementation used a Cloudflare Worker + D1 backend and a Vercel-hosted frontend.
On 2027-01-01 the user asked for a GitHub-only stack: GitHub Pages + GitHub Actions frontend,
Google Forms/Sheets for static quizzes, and an optional self-hosted Node API (for example on
altare.gg). See `docs/decisions.md` D-020..D-024.

- `worker/` — Worker API (`src/index.js`), `wrangler.jsonc`, D1 migration
- `worker.test.mjs` — tests for the Worker API (the Node server has its own tests)
- `vercel.json` — Vercel build config
- `deploy-web.yml`, `deploy-worker.yml` — old GitHub Actions deploy workflows
- `serve.log` — old local preview log
