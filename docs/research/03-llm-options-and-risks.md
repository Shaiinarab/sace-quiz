# Research 03 — Embedded LLM: where it helps, and the Iran constraint

**Question:** how should an LLM be embedded to raise output quality without creating a dependency
that breaks for Iranian students or lends false authority to the answer key?

**Access date: 2026-12-31.**

## 1. Where an LLM genuinely adds value

| Use | Value | Risk | MVP? |
|---|---|---|---|
| **Drafting items from a concept + misconception seed** | Faster bank growth; suggestions for plausible distractors | Flawed items, ambiguous keys, cueing (see 02 §5) | **Yes — authoring time, human review** |
| **Rewriting stems/explanations into clear Persian** | Better readability and consistent terminology | Translationese; breaks RTL/LTR code blocks | **Yes — authoring time, human review** |
| **Critique pass on an item** ("find two defensible answers", "is this distractor implausible?") | Cheap second pair of eyes | Misses errors; automation bias if trusted | **Yes — as a checklist aid, not the reviewer** |
| **Hints ladder / "explain this again"** for a learner | personalised support | Wrong maths; off-topic; prompt injection from learner text | **No — phase 2 pilot, behind a flag** |
| **Report narrative personalisation** ("you like systems but scored low on OS…") | Warmer report | Must not invent results; template is safer | **Later — template first** |
| **Short-answer grading** | Handles open responses | Moderate agreement; lenient; weaker on higher-order answers | **No** |

The last row matters: the evidence in 02 §5 says LLM grading is usable as an assistant with human
oversight for low-stakes checks, **not** as the sole judge of a skill score. Our MVP stays
multiple-choice with reviewed keys.

## 2. Technical path inside Apps Script

- Apps Script can call any HTTPS JSON API with `UrlFetchApp` (20,000 calls/day consumer, 100,000
  Workspace; 50 MB response limit —
  [quota docs](https://developers.google.com/apps-script/guides/services/quotas)).
- Google's own Workspace codelab shows the pattern: read the API key from Script Properties, POST
  a JSON body with `UrlFetchApp.fetch(url, {method:'post', contentType:'application/json', ...})`,
  parse the JSON response
  ([Google Workspace + Gemini codelab](https://codelabs.developers.google.com/codelabs/gemini-workspace)).
- Keys must live in **Script Properties** (9 KB per value) or be passed by the deployer at
  runtime; never in the HTML client.

## 3. The Gemini API / Iran constraint

The official Gemini API available-regions page (read 2026-12-31) lists roughly 231 countries and
territories. Iraq, Israel, Jordan, Kuwait, Qatar, Saudi Arabia, Turkey, UAE, and Yemen are on it;
**Iran is not**
([Available regions](https://aistudio.google.com/docs/available-regions)).

The Gemini API Additional Terms (effective 2026-03-23) state: *"You may only access the Services
(or make API Clients available to users) within an available region."* (quoted from
[Gemini API terms](https://ai.google.dev/gemini-api/terms), read 2026-12-31).

**Consequence:** do not build the quiz so that scoring, item delivery, or a promised feature
depends on the Gemini API for students in Iran. Routing around this with a proxy/VPN is not a
recommended design — it is fragile for users and ignores the stated terms. Two safe readings:

- **Authoring-time use** (content team runs an LLM from wherever they legitimately are) stores
  only reviewed static content in the Sheet; learners never touch the API. (Still check the
  provider's terms for where the content team is located.)
- **A different provider** whose terms and region list allow Iran — or a locally run open-weight
  model on the author's machine.

Mark `OPEN:` whether the free Gemini tier is even usable for authoring from this workspace's
location; do not assume.

## 4. Runtime options that do not depend on Gemini

1. **SACE `zceaai` gateway** — association-owned, OpenAI-compatible
   (`POST /v1/chat/completions`, `model: "zceaai-flock"`), Cloudflare Workers, free to deploy, no
   KYC. Keyless floor = Pollinations; optional provider keys = groq, gemini, openrouter, cerebras,
   nvidia. Limits: **30 chat requests/min per client IP**, **64 KB** request body, **20 s** per
   provider before fallback, per-isolate rate limiting, CORS scoped to `/v1/*`
   ([local README](../../../association/ai/zceaai/README.md)).
   - Fit: good for a **pilot** of a "coach" button. Watch out: (a) rate limit is per client IP and
     per isolate, so an Apps Script deployment (one egress IP) calling it for many students shares
     that bucket; (b) an Apple/Android/ISP-level block of Workers or the upstream providers from
     Iran is possible and untested; (c) the gateway is an association project — do not couple
     the quiz's core function to it.
2. **Any other OpenAI-compatible provider** with free tier and an acceptable region policy: same
   `UrlFetchApp` call shape, plus its own key in Script Properties. Verify its terms and region
   list first.
3. **No runtime LLM** — static hints and explanations stored per item. Fast, free, offline, and
   reviewable.

## 5. Guardrails if a runtime LLM is enabled (phase 2 pilot)

- **Server-side only** through an Apps Script function (e.g. `coachHint(sessionId, itemId,
  questionText)`); browser never sees a key or provider URL.
- **Feature flag** in `Config`; off by default. If the provider fails or times out, fall back to
  the stored static hint/explanation — never block the quiz.
- **The LLM never decides correctness or score.** It only generates text for hints, rephrasing,
  or (if ever) a rubric-based draft that a human reviews.
- **Treat student text and item text as untrusted.** Keep the system prompt fixed; strip/limit
  free text; the model may only answer about the given item. Prompt-injection attempts must not
  change scoring or leak instructions.
- **No PII in prompts.** Use session codes, not names or emails.
- **Log** every prompt/response (truncated) to a `LLMLogs` tab with session id, timestamp, token
  estimate; cap output length and rate (e.g. 3 coach calls per session); add a global daily cap.
- **Measure before trusting:** on a sample of 30–50 hints, a human rates correctness/helpfulness
  and prompt-injection resistance. Report agreement; kill the feature if it fails.
- **Disclose** in the UI: "hint generated by AI; may be wrong".

## 6. Recommendation (decision D-006)

| Layer | What | When |
|---|---|---|
| **L0** | No runtime LLM. Reviewed static items + explanations + per-distractor feedback. | MVP |
| **L1** | LLM drafts items, distractors, Persian wording, explanations **offline**; mandatory human review with `reviewed_by`. | MVP and always |
| **L2** | Optional "coach" hint / rewrite via zceaai (or another allowed provider) behind a flag, with the guardrails above. | After pilot, only if a measured benefit is worth the risk |

This keeps the "embedded LLM for quality" ambition where the evidence supports it — **authoring
quality** — and treats the runtime coach as an experiment, not core infrastructure.

## OPEN

- Does the target network in Iran reach `zceaai`'s Workers host and the upstream providers?
  Untested.
- Which LLM will draft items, and where is the content team running it? Needed before using L1 at
  scale.
- Is there any provider acceptable under both its terms and Iranian access? Only relevant for L2.
