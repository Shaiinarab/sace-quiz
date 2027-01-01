/**
 * SACE Quiz — Google Forms generator (free, Apps Script).
 *
 * Creates 10 graded Google Forms quizzes from content/quizzes.json and a Google Sheet that
 * lists every form link. Responses for each form live in Google Sheets (free).
 *
 * How to run (5 minutes, once):
 *   1. Go to https://script.google.com → New project.
 *   2. Replace the default Code.gs content with this file.
 *   3. Run `createQuizzes()` and approve the permissions prompt.
 *   4. Open "Execution log": it prints a JSON block (quiz id -> form links) and the Sheet URL.
 *   5. Paste the JSON block into content/quizzes.json under "google_forms" and commit.
 *      The GitHub Pages hub will then show the Google Forms link next to each quiz.
 *
 * Notes:
 *   - This script fetches the specs from the public GitHub repo (raw.githubusercontent.com).
 *     After you change items, push to main first, then run it again.
 *   - Google Forms cannot do adaptive selection (only section-level branching), so the
 *     two-axis adaptive diagnostic stays on GitHub Pages. Forms are for the 10 fixed quizzes.
 *   - Re-running creates new forms. Delete old ones or set REUSE_SHEET_URL/REUSE_FOLDER_ID.
 */

const REPO_RAW = 'https://raw.githubusercontent.com/Shaiinarab/sace-quiz/main';

function fetchJson_(path) {
  const res = UrlFetchApp.fetch(`${REPO_RAW}/${path}`, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    throw new Error(`GET ${path} returned ${res.getResponseCode()}`);
  }
  return JSON.parse(res.getContentText());
}

function createQuizzes() {
  const bank = fetchJson_('content/bank.json');
  const catalog = fetchJson_('content/quizzes.json');
  const itemsById = {};
  bank.items.forEach(function (it) {
    itemsById[it.id] = it;
  });

  const folder = DriveApp.createFolder('SACE Quiz — Google Forms');
  const sheet = SpreadsheetApp.create('SACE Quiz — form links');
  sheet.getActiveSheet().appendRow(['id', 'title_fa', 'form_url', 'edit_url', 'questions']);

  const links = {};

  catalog.quizzes.forEach(function (q) {
    const form = FormApp.create(q.title_fa);
    form.setDescription(q.description_fa + '\n' + (q.level_fa || ''));
    form.setIsQuiz(true);

    q.item_ids.forEach(function (itemId) {
      const it = itemsById[itemId];
      if (!it) return;
      const item = form.addMultipleChoiceItem();
      item
        .setTitle(it.prompt_fa + (it.code ? '\n\n' + it.code : ''))
        .setPoints(1)
        .setRequired(true);
      item.setChoices(
        it.choices_fa.map(function (choice, idx) {
          return item.createChoice(choice, idx === it.answer_index);
        })
      );
      item.setFeedbackForCorrect(
        FormApp.createFeedback().setText('درست است. ' + it.explanation_fa).build()
      );
      item.setFeedbackForIncorrect(
        FormApp.createFeedback()
          .setText('پاسخ درست: ' + it.choices_fa[it.answer_index] + '. ' + it.explanation_fa)
          .build()
      );
    });

    const formUrl = form.getPublishedUrl();
    links[q.id] = {
      title_fa: q.title_fa,
      form_url: formUrl,
      edit_url: form.getEditUrl(),
    };
    sheet.getActiveSheet().appendRow([q.id, q.title_fa, formUrl, form.getEditUrl(), q.item_ids.length]);
    DriveApp.getFileById(form.getId()).moveTo(folder);
    Logger.log(q.id + ' → ' + formUrl);
  });

  Logger.log('SHEET: ' + sheet.getUrl());
  Logger.log('COPY THIS INTO content/quizzes.json .google_forms:');
  Logger.log(JSON.stringify(links, null, 2));
}
