# Google Forms + Google Sheets (optional, free)

The GitHub Pages site already serves 10 playable quizzes and the two-axis diagnostic with no
external services. This folder adds a fully free **Google Forms** copy of the same 10 quizzes so
you can share them with students who prefer Forms, and collect responses in Google Sheets.

## Make the 10 Forms (one run, about 2 minutes)

1. Open <https://script.google.com> and create a new project.
2. Paste [`forms-generator.gs`](forms-generator.gs) into `Code.gs`.
3. Run `createQuizzes()` and accept the permissions prompt.
4. Read the **Execution log**:
   - It prints each form link.
   - It prints the URL of the spreadsheet `SACE Quiz — form links`.
   - It prints a JSON block. Copy it into `content/quizzes.json` under `"google_forms"`
     (create the key if it is missing), then commit. The hub will show each form link.
5. Each form is already a graded quiz: correct answers, 1 point per question, and feedback
   with the explanation. To collect answers in a Sheet: open a form → **Responses** → link to
   Sheets (or **Get summary of responses**).

The script fetches `content/quizzes.json` and `content/bank.json` from
`https://raw.githubusercontent.com/Shaiinarab/sace-quiz/main`. After you edit items, push to
`main` first, then run it again.

## Limits (verified in `docs/research/01-google-stack-limits.md`)

- Google Forms cannot do adaptive item selection. Branching is section-level only.
  So the adaptive two-axis diagnostic stays on GitHub Pages.
- Apps Script consumer accounts have a daily runtime quota; this generator runs once and takes
  seconds.
- Google access from Iran is untested here. Treat Forms as an extra channel, not the only one.

## What about the diagnostic data?

Two free options:

1. **No backend (default).** The report is saved in the browser and encoded into a shareable
   link (`diagnostic.html#r=...`). No server, no account.
2. **Self-hosted API.** Run `server/server.mjs` on any Node host (for example the altare.gg
   app with 4 GB RAM), then set the GitHub repo variable `QUIZ_API_BASE` to its public URL.
   Reports get an 8-character code and can be read at `/api/reports/<code>`.
