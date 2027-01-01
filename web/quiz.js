// Fixed topic quiz runner: one question at a time, instant feedback, review at the end.
import { faDigits } from './engine.js';

const app = document.getElementById('app');
const state = {
  bank: null,
  catalog: null,
  quiz: null,
  items: [],
  index: 0,
  answers: [],
  done: false,
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const faNum = (n) => faDigits(n);
const choiceKeys = ['الف', 'ب', 'پ', 'ت'];
const hasArabic = (s) => /\p{Script=Arabic}/u.test(s);

function domainLabel(id) {
  const d = state.bank?.domains?.find((x) => x.id === id);
  return d ? d.label_fa : id;
}

function pilotWarn() {
  return state.bank?.config?.pilot_mode
    ? `<p class="warn">${esc(state.bank.config.pilot_warning_fa || 'نسخهٔ آزمایشی')}</p>`
    : '';
}

function errorCard(message) {
  app.innerHTML = `<section class="card"><h2>بارگذاری نشد</h2><p>${esc(message)}</p>
    <div class="actions"><a class="btn primary" href="./">بازگشت به کوییزها</a></div></section>`;
}

function renderMissing() {
  app.innerHTML = `<section class="card"><h2>این کوییز پیدا نشد</h2>
    <p class="muted">شناسهٔ کوییز در نشانی صفحه درست نیست.</p>
    <div class="actions"><a class="btn primary" href="./">دیدن همهٔ کوییزها</a></div></section>`;
}

function saveScore(correct, total) {
  try {
    localStorage.setItem(
      `sace-quiz:score:${state.quiz.id}`,
      JSON.stringify({ correct, total, at: new Date().toISOString() })
    );
  } catch {
    // storage may be unavailable; the result still shows on screen
  }
}

async function init() {
  try {
    const params = new URLSearchParams(location.search);
    const id = params.get('q');
    const [bankRes, quizRes] = await Promise.all([
      fetch('./content/bank.json', { cache: 'no-store' }),
      fetch('./content/quizzes.json', { cache: 'no-store' }),
    ]);
    if (!bankRes.ok || !quizRes.ok) throw new Error('پاسخ نامعتبر از سرور');
    state.bank = await bankRes.json();
    state.catalog = await quizRes.json();
    state.quiz = state.catalog.quizzes.find((q) => q.id === id) || null;
    if (!state.quiz) {
      renderMissing();
      return;
    }
    const byId = new Map(state.bank.items.map((i) => [i.id, i]));
    state.items = state.quiz.item_ids.map((iid) => byId.get(iid)).filter(Boolean);
    if (state.items.length === 0) {
      renderMissing();
      return;
    }
    document.title = `${state.quiz.title_fa} — SACE`;
    document.getElementById('page-title').textContent = state.quiz.title_fa;
    document.getElementById('page-lead').textContent =
      `${state.quiz.level_fa || ''} · ${faNum(state.items.length)} پرسش · حدود ${faNum(state.quiz.minutes)} دقیقه`;
    renderQuestion();
  } catch (e) {
    errorCard(`فایل‌های کوییز بارگذاری نشد. اتصال خود را بررسی کن. (${e.message})`);
  }
}

function renderQuestion() {
  const it = state.items[state.index];
  const n = state.index + 1;
  const total = state.items.length;
  app.innerHTML = `<section class="card">
    <p class="step">${esc(state.quiz.title_fa)}</p>
    <h2>پرسش ${faNum(n)} از ${faNum(total)}</h2>
    <p class="muted">${
      state.quiz.domain_id
        ? `حوزه: ${esc(domainLabel(state.quiz.domain_id))}`
        : 'پرسش ترکیبی از چند حوزه'
    }</p>
    ${pilotWarn()}
    <p>${esc(it.prompt_fa)}</p>
    ${it.code ? `<pre class="code" dir="ltr"><code>${esc(it.code)}</code></pre>` : ''}
    <div class="choice-list" role="group" aria-label="گزینه‌ها">
      ${it.choices_fa
        .map(
          (c, i) =>
            `<button type="button" class="choice-btn" data-choice="${i}">
              <span class="choice-key" aria-hidden="true">${choiceKeys[i] ?? i + 1}</span>
              <span${hasArabic(c) ? '' : ' dir="ltr"'}>${esc(c)}</span>
            </button>`
        )
        .join('')}
    </div>
    <div id="feedback"></div>
    <div class="actions">
      <a class="btn small" href="./">بازگشت به کوییزها</a>
      <button type="button" class="btn primary" id="next-btn" hidden>${
        n === total ? 'دیدن نتیجه' : 'پرسش بعد'
      }</button>
    </div>
  </section>`;

  let answered = false;
  const list = app.querySelector('.choice-list');
  const nextBtn = document.getElementById('next-btn');

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-choice]');
    if (!btn || answered) return;
    answered = true;
    const selected = Number(btn.dataset.choice);
    const correct = selected === it.answer_index;
    state.answers[state.index] = { itemId: it.id, selectedIndex: selected, correct };

    for (const b of list.querySelectorAll('button[data-choice]')) {
      const idx = Number(b.dataset.choice);
      b.disabled = true;
      if (idx === it.answer_index) b.classList.add('correct');
      else if (b === btn) b.classList.add('wrong');
    }

    const fb = document.getElementById('feedback');
    fb.innerHTML = `<div class="feedback-box${correct ? '' : ' bad'}">
      <strong>${correct ? 'درست است.' : 'درست نبود.'}</strong>
      ${
        correct
          ? esc(it.feedback_fa[selected])
          : `پاسخ درست: <span${hasArabic(it.choices_fa[it.answer_index]) ? '' : ' dir="ltr"'}>${esc(
              it.choices_fa[it.answer_index]
            )}</span>. ${esc(it.feedback_fa[selected])}`
      }
      <p class="muted" style="margin:6px 0 0">${esc(it.explanation_fa)}</p>
    </div>`;
    nextBtn.hidden = false;
    nextBtn.focus();
  });

  nextBtn.addEventListener('click', () => {
    if (state.index + 1 >= state.items.length) {
      finish();
      return;
    }
    state.index += 1;
    renderQuestion();
    window.scrollTo({ top: 0 });
  });
  window.scrollTo({ top: 0 });
}

function finish() {
  state.done = true;
  const total = state.items.length;
  const correct = state.answers.filter((a) => a && a.correct).length;
  const percent = Math.round((correct / total) * 100);
  saveScore(correct, total);
  const message =
    percent === 100
      ? 'همه را درست جواب دادی. این حوزه را جدی بگیر و سراغ پروژه یا مبحث سخت‌تر برو.'
      : percent >= 70
        ? 'پایهٔ خوبی داری. توضیح پرسش‌های اشتباه را بخوان تا جای خالی را پیدا کنی.'
        : percent >= 40
          ? 'چند بخش را می‌دانی. توضیح‌ها را بخوان و بعد سراغ نقشهٔ راه همین حوزه برو.'
          : 'تازه شروع مسیر است. نگران نباش؛ توضیح هر پرسش پایین‌تر آمده و می‌توانی بعداً دوباره امتحان کنی.';

  const review = state.items
    .map((it, idx) => {
      const a = state.answers[idx];
      const ok = a && a.correct;
      const your =
        a && a.selectedIndex !== null
          ? `<span${hasArabic(it.choices_fa[a.selectedIndex]) ? '' : ' dir="ltr"'}>${esc(
              it.choices_fa[a.selectedIndex]
            )}</span>`
          : 'بی‌پاسخ';
      return `<li class="review-item">
        <p><strong>${faNum(idx + 1)}.</strong> ${esc(it.prompt_fa)}</p>
        ${it.code ? `<pre class="code" dir="ltr"><code>${esc(it.code)}</code></pre>` : ''}
        <p class="kv">پاسخ تو: ${your} · <span class="${ok ? 'ok' : 'bad'}">${
          ok ? 'درست' : 'نادرست'
        }</span></p>
        ${
          ok
            ? ''
            : `<p class="kv">پاسخ درست: <span${
                hasArabic(it.choices_fa[it.answer_index]) ? '' : ' dir="ltr"'
              }>${esc(it.choices_fa[it.answer_index])}</span></p>`
        }
        <p class="kv">${esc(it.explanation_fa)}</p>
      </li>`;
    })
    .join('');

  const domainLinks =
    state.quiz.domain_id && state.bank.domains
      ? state.bank.domains.find((d) => d.id === state.quiz.domain_id)?.roadmap_links || []
      : [];

  app.innerHTML = `<section class="card">
    <p class="step">نتیجه — ${esc(state.quiz.title_fa)}</p>
    <h2>${percent === 100 ? 'آفرین!' : 'نتیجهٔ کوییز'}</h2>
    ${pilotWarn()}
    <p class="score-big">${faNum(correct)} از ${faNum(total)} درست (${faNum(percent)}٪)</p>
    <p class="muted">${esc(message)}</p>
    <div class="actions">
      <button type="button" class="btn primary" id="retry-btn">تلاش دوباره</button>
      <a class="btn" href="./">همهٔ کوییزها</a>
      <a class="btn" href="./diagnostic.html">آزمون دو‌محوری</a>
    </div>
    ${
      domainLinks.length
        ? `<p class="kv" style="margin-top:12px">مسیر پیشنهادی: ${domainLinks
            .map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`)
            .join(' · ')}</p>`
        : ''
    }
    <h3>بازبینی پرسش‌ها</h3>
    <ol class="review-list">${review}</ol>
  </section>`;

  document.getElementById('retry-btn').addEventListener('click', () => {
    state.index = 0;
    state.answers = [];
    state.done = false;
    renderQuestion();
    window.scrollTo({ top: 0 });
  });
  window.scrollTo({ top: 0 });
}

init();
