import {
  activeInterestItems,
  scoreInterest,
  selectDomains,
  initSkillState,
  pickNext,
  applyAnswer,
  totalSkillItems,
  skillSummary,
  buildReport,
  FAMILIARITY_LABELS_FA,
} from './engine.js';

const app = document.getElementById('app');
const cfg = window.QUIZ_CONFIG || { apiBase: '' };

const state = {
  bank: null,
  sessionId: newId('s_'),
  consentAt: null,
  intake: null,
  interestResult: null,
  selected: null,
  familiarity: {},
  skill: null,
  total: 0,
  current: null,
  itemShownAt: 0,
  hintShown: false,
  report: null,
  reportCode: null,
  saving: 'idle',
  saveError: null,
  shareUrl: null,
  shared: false,
};

function newId(prefix) {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const faDigit = (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)] ?? ch;
const faNum = (n) => String(n).replace(/\d/g, faDigit);
const fmtMean = (m) => (m === null || m === undefined ? '—' : faNum(Number(m).toFixed(1)));

/* Report share link (no backend): report JSON, UTF-8, base64url in the URL hash. */
function encodeReport(report) {
  const bytes = new TextEncoder().encode(JSON.stringify(report));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function readSharedReport() {
  const m = /(?:^#|&)r=([A-Za-z0-9_-]+)/.exec(location.hash || '');
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const report = JSON.parse(new TextDecoder().decode(bytes));
    return report && Array.isArray(report.interest) ? report : null;
  } catch {
    return null;
  }
}

function domainLabel(id) {
  const d = state.bank.domains.find((x) => x.id === id);
  return d ? d.label_fa : id;
}

function errorCard(message) {
  app.innerHTML = `<section class="card"><h2>بارگذاری نشد</h2><p>${esc(message)}</p>
    <div class="actions"><button type="button" class="btn primary" id="reload-btn">تلاش دوباره</button></div></section>`;
  document.getElementById('reload-btn')?.addEventListener('click', () => init());
}

async function init() {
  try {
    const res = await fetch('./content/bank.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`پاسخ نامعتبر از سرور (${res.status})`);
    state.bank = await res.json();
    if (!state.bank || !state.bank.config || !Array.isArray(state.bank.items)) {
      throw new Error('فایل محتوای کوییز ناقص است.');
    }
    const shared = readSharedReport();
    if (shared) {
      state.report = shared;
      state.shared = true;
      state.saving = 'local';
      renderReport();
      return;
    }
    renderIntake();
  } catch (e) {
    errorCard(`فایل محتوای کوییز بارگذاری نشد. اتصال خود را بررسی کن و دوباره تلاش کن. (${e.message})`);
  }
}

/* ---------- Stage 1: intake ---------- */

function yearOptions(degree) {
  if (degree === 'master') {
    return [
      { value: 'm1', label: 'ترم ۱ یا ۲' },
      { value: 'm2', label: 'ترم ۳ یا بیشتر' },
    ];
  }
  return ['1', '2', '3', '4'].map((v) => ({ value: v, label: `سال ${faNum(v)}` }));
}

function renderIntake() {
  const pilotNote = state.bank.config.pilot_mode
    ? `<p class="warn">${esc(state.bank.config.pilot_warning_fa || 'نسخهٔ آزمایشی')}</p>`
    : '';
  app.innerHTML = `<section class="card">
    <p class="step">شروع</p>
    <h2>چند سؤال کوتاه دربارهٔ خودت</h2>
    ${pilotNote}
    <p class="muted">در پایان یک گزارش از علاقه‌ها و تصویر فعلی مهارتت می‌گیری. هیچ پاسخ درستی برای سؤال‌های علاقه وجود ندارد و پاسخ‌های مهارتی هم نمرهٔ مدرسه نیستند.</p>
    <form id="intake-form" novalidate>
      <div class="field">
        <label for="f-degree">مقطع</label>
        <select id="f-degree" name="degree" required>
          <option value="undergrad">کارشناسی</option>
          <option value="master">کارشناسی ارشد</option>
        </select>
      </div>
      <div class="field">
        <label for="f-year">سال یا ترم</label>
        <select id="f-year" name="year" required>${yearOptions('undergrad')
          .map((o) => `<option value="${o.value}">${esc(o.label)}</option>`)
          .join('')}</select>
      </div>
      <div class="field">
        <label for="f-goal">بیشتر برای چه آمده‌ای؟</label>
        <select id="f-goal" name="goal" required>
          <option value="roadmap">می‌خواهم مسیر یادگیری‌ام را پیدا کنم</option>
          <option value="self-check">می‌خواهم سطح و علاقه‌ام را بسنجم</option>
          <option value="project">می‌خواهم ایدهٔ پروژه پیدا کنم</option>
        </select>
      </div>
      <label class="check">
        <input type="checkbox" id="f-consent" required>
        <span>موافقم پاسخ‌هایم برای بهبود این کوییز و پژوهش آموزشی، به‌صورت بی‌نام ذخیره شود. هر زمان بخواهی می‌توانی بدون ارسال، گزارش را ببینی و چاپ کنی.</span>
      </label>
      <p class="muted" id="intake-error" role="alert" hidden></p>
      <div class="actions">
        <button type="submit" class="btn primary">شروع کوییز</button>
      </div>
    </form>
  </section>`;

  const degree = document.getElementById('f-degree');
  const year = document.getElementById('f-year');
  degree.addEventListener('change', () => {
    year.innerHTML = yearOptions(degree.value)
      .map((o) => `<option value="${o.value}">${esc(o.label)}</option>`)
      .join('');
  });

  document.getElementById('intake-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const err = document.getElementById('intake-error');
    if (!document.getElementById('f-consent').checked) {
      err.textContent = 'برای ادامه باید موافقت‌نامه را بپذیری. اگر نمی‌خواهی، همین‌جا می‌توانی صفحه را ببندی.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    state.consentAt = new Date().toISOString();
    state.intake = { degree: degree.value, year: year.value, goal: document.getElementById('f-goal').value };
    state.interestResult = null;
    state.selected = null;
    state.familiarity = {};
    state.skill = null;
    state.current = null;
    state.report = null;
    state.reportCode = null;
    state.saving = 'idle';
    state.saveError = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    renderInterest();
  });
  window.scrollTo({ top: 0 });
}

/* ---------- Stage 2: interest ---------- */

function renderInterest() {
  const items = activeInterestItems(state.bank);
  app.innerHTML = `<section class="card">
    <p class="step">گام ۱ از ۳ — علاقه‌ها</p>
    <h2>چقدر این کارها را دوست داری؟</h2>
    <p class="muted">برای هر جمله یک عدد از ۱ تا ۵ را انتخاب کن. اگر تجربه‌ای نداری، «؟» را بزن؛ همان پاسخ هم برای ما مفید است.</p>
    <div class="scale-legend"><span>۱ = اصلاً دوست ندارم</span><span>۵ = خیلی دوست دارم</span></div>
    <ol class="interest-list" id="interest-list">${items
      .map(
        (it) =>
          `<li class="interest-item" data-id="${esc(it.id)}">
            <p class="prompt" id="p-${esc(it.id)}">${esc(it.prompt_fa)}</p>
            <div class="scale" role="group" aria-labelledby="p-${esc(it.id)}">
              ${[1, 2, 3, 4, 5]
                .map(
                  (v) =>
                    `<button type="button" class="scale-btn" data-value="${v}" aria-pressed="${
                      state.interestAnswers?.[it.id] === v
                    }" aria-label="${faNum(v)} از ۵">${faNum(v)}</button>`
                )
                .join('')}
              <button type="button" class="scale-btn dont-know" data-value="null" aria-pressed="${
                state.interestAnswers?.[it.id] === null
              }" aria-label="نمی‌دانم یا امتحان نکرده‌ام">؟</button>
            </div>
          </li>`
      )
      .join('')}</ol>
    <p class="muted" id="interest-progress">پاسخ‌داده: ${faNum(0)} از ${faNum(items.length)}</p>
    <div class="actions">
      <button type="button" id="interest-next" class="btn primary" disabled>ادامه</button>
    </div>
  </section>`;

  if (!state.interestAnswers) state.interestAnswers = {};
  const list = document.getElementById('interest-list');
  const nextBtn = document.getElementById('interest-next');
  const progress = document.getElementById('interest-progress');

  const refresh = () => {
    const answered = items.filter((it) => it.id in state.interestAnswers).length;
    progress.textContent = `پاسخ‌داده: ${faNum(answered)} از ${faNum(items.length)}`;
    nextBtn.disabled = answered < items.length;
  };

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    const id = btn.closest('.interest-item')?.dataset.id;
    if (!id) return;
    const value = btn.dataset.value === 'null' ? null : Number(btn.dataset.value);
    state.interestAnswers[id] = value;
    for (const b of btn.parentElement.querySelectorAll('button[data-value]')) {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
    }
    refresh();
  });

  nextBtn.addEventListener('click', () => {
    if (Object.keys(state.interestAnswers).length < items.length) return;
    state.interestResult = scoreInterest(state.bank, state.interestAnswers);
    state.selected = selectDomains(state.bank, state.interestResult);
    state.familiarity = {};
    renderFamiliarity();
  });
  refresh();
  window.scrollTo({ top: 0 });
}

/* ---------- Stage 3: familiarity for the two interest-led domains ---------- */

function renderFamiliarity() {
  const top = state.selected.top;
  app.innerHTML = `<section class="card">
    <p class="step">گام ۲ از ۳ — آشنایی</p>
    <h2>در این دو حوزه چقدر تجربه داری؟</h2>
    <p class="muted">این دو حوزه را از روی علاقه‌هایت انتخاب کردیم. یک حوزهٔ پایه هم همیشه سنجیده می‌شود.</p>
    ${top
      .map(
        (id) =>
          `<div class="interest-item" data-domain="${esc(id)}">
            <p class="prompt"><strong>${esc(domainLabel(id))}</strong></p>
            <div class="scale" role="group" aria-label="آشنایی با ${esc(domainLabel(id))}">
              ${FAMILIARITY_LABELS_FA.map(
                (label, v) =>
                  `<button type="button" class="scale-btn dont-know" data-value="${v}" aria-pressed="${
                    state.familiarity[id] === v
                  }" style="width:auto;border-radius:10px;padding:0 14px">${esc(label)}</button>`
              ).join('')}
            </div>
          </div>`
      )
      .join('')}
    <div class="actions">
      <button type="button" id="fam-next" class="btn primary" disabled>شروع بخش مهارت</button>
    </div>
  </section>`;

  const nextBtn = document.getElementById('fam-next');
  const refresh = () => {
    nextBtn.disabled = !top.every((id) => id in state.familiarity);
  };
  app.querySelectorAll('.interest-item[data-domain]').forEach((row) => {
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-value]');
      if (!btn) return;
      const id = row.dataset.domain;
      state.familiarity[id] = Number(btn.dataset.value);
      for (const b of row.querySelectorAll('button[data-value]')) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      }
      refresh();
    });
  });
  nextBtn.addEventListener('click', () => {
    if (!top.every((id) => id in state.familiarity)) return;
    startSkill();
  });
  refresh();
  window.scrollTo({ top: 0 });
}

/* ---------- Stage 4: adaptive skill items ---------- */

function startSkill() {
  state.skill = initSkillState(state.bank, state.selected.measured);
  state.total = totalSkillItems(state.bank, state.selected.measured);
  nextSkillItem();
}

function nextSkillItem() {
  const item = pickNext(state.bank, state.skill, state.sessionId);
  if (!item) {
    finishSkill();
    return;
  }
  state.current = item;
  state.hintShown = false;
  state.itemShownAt = performance.now();
  renderSkillItem();
  window.scrollTo({ top: 0 });
}

function renderSkillItem() {
  const item = state.current;
  const number = state.skill.answers.length + 1;
  const choiceKeys = ['الف', 'ب', 'پ', 'ت'];
  app.innerHTML = `<section class="card">
    <p class="step">گام ۳ از ۳ — مهارت</p>
    <h2>پرسش ${faNum(number)} از ${faNum(state.total)}</h2>
    <p class="muted">حوزه: ${esc(domainLabel(item.domain_id))}</p>
    <p>${esc(item.prompt_fa)}</p>
    ${item.code ? `<pre class="code" dir="ltr"><code>${esc(item.code)}</code></pre>` : ''}
    <div class="choice-list" role="group" aria-label="گزینه‌ها">
      ${item.choices_fa
        .map(
          (c, i) =>
            `<button type="button" class="choice-btn" data-choice="${i}">
              <span class="choice-key" aria-hidden="true">${choiceKeys[i] ?? i + 1}</span>
              <span${/\p{Script=Arabic}/u.test(c) ? '' : ' dir="ltr"'}>${esc(c)}</span>
            </button>`
        )
        .join('')}
    </div>
    <div class="actions">
      <button type="button" class="btn small" id="hint-btn" aria-expanded="false" aria-controls="hint-box">راهنمایی</button>
      <button type="button" class="btn small" id="skip-btn">نمی‌دانم؛ رد کن</button>
    </div>
    <div class="hint-box" id="hint-box" hidden>${esc(item.hint_fa)}</div>
    <p class="muted" style="margin-top:12px;font-size:0.85rem">پاسخ درست یا غلط بلافاصله نشان داده نمی‌شود؛ در گزارش توضیح هر پرسش را می‌بینی.</p>
  </section>`;

  let locked = false;
  const answer = (selectedIndex) => {
    if (locked) return;
    locked = true;
    applyAnswer(state.bank, state.skill, item, selectedIndex, performance.now() - state.itemShownAt, state.hintShown);
    nextSkillItem();
  };

  app.querySelector('.choice-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-choice]');
    if (!btn) return;
    answer(Number(btn.dataset.choice));
  });
  document.getElementById('skip-btn').addEventListener('click', () => answer(null));
  const hintBtn = document.getElementById('hint-btn');
  hintBtn.addEventListener('click', () => {
    state.hintShown = true;
    document.getElementById('hint-box').hidden = false;
    hintBtn.setAttribute('aria-expanded', 'true');
  });
}

/* ---------- Stage 5: report ---------- */

function finishSkill() {
  const skill = skillSummary(state.bank, state.skill);
  state.report = buildReport(state.bank, {
    reportCode: null,
    createdAt: new Date().toISOString(),
    intake: state.intake,
    familiarity: state.familiarity,
    interestResult: state.interestResult,
    selected: state.selected,
    state: state.skill,
    skill,
  });
  state.saving = cfg.apiBase ? 'idle' : 'local';
  state.shared = false;
  if (!cfg.apiBase) {
    const encoded = encodeReport(state.report);
    state.shareUrl = `${location.origin}${location.pathname}${location.search}#r=${encoded}`;
    try {
      localStorage.setItem('sace-quiz:last-report-url', state.shareUrl);
    } catch {
      // storage can be off; the share button still copies location.href
    }
    history.replaceState(null, '', `#r=${encoded}`);
  } else {
    state.shareUrl = null;
  }
  renderReport();
  if (cfg.apiBase) submitReport();
}

function saveBoxHtml() {
  if (state.saving === 'disabled') {
    return 'ذخیرهٔ سرور در این نسخه فعال نیست. گزارش را چاپ یا به‌صورت PDF ذخیره کن.';
  }
  if (state.saving === 'local') {
    const prefix = state.shared
      ? 'این گزارش از روی یک لینک اشتراکی باز شده است. '
      : 'گزارش در مرورگر تو ذخیره شد و روی سرور فرستاده نشد. ';
    return `${prefix}برای اشتراک، لینک گزارش را کپی کن.
      <div class="copy-row">
        <button type="button" class="btn small" id="copy-share">کپی لینک گزارش</button>
        <span class="muted" id="copy-status" role="status"></span>
      </div>`;
  }
  if (state.saving === 'idle' || state.saving === 'saving') {
    return 'در حال ذخیرهٔ گزارش…';
  }
  if (state.saving === 'saved') {
    return `ذخیره شد. کد گزارش: <strong class="code">${esc(state.reportCode)}</strong> — با این کد می‌توانی بعداً گزارش را باز کنی.`;
  }
  return `ذخیره نشد${state.saveError ? ` (${esc(state.saveError)})` : ''}. گزارش را چاپ یا ذخیره کن. <button type="button" class="btn small" id="save-retry">تلاش دوباره</button>`;
}

function renderSaveBox() {
  const box = document.getElementById('save-box');
  if (box) box.innerHTML = saveBoxHtml();
}

async function submitReport() {
  if (!cfg.apiBase || !state.report) return;
  state.saving = 'saving';
  state.saveError = null;
  renderSaveBox();
  const payload = {
    sessionId: state.sessionId,
    consent: true,
    consentAt: state.consentAt,
    intake: state.intake,
    interestAnswers: state.interestAnswers,
    familiarity: state.familiarity,
    answers: state.skill.answers.map((a) => ({
      itemId: a.itemId,
      selectedIndex: a.selectedIndex,
      timeMs: a.timeMs,
      hintUsed: a.hintUsed,
    })),
  };
  try {
    const res = await fetch(`${cfg.apiBase}/api/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.ok !== true) {
      throw new Error(data?.error?.message || `خطای ${res.status}`);
    }
    state.saving = 'saved';
    state.reportCode = data.report_code;
    if (data.report) state.report = data.report;
  } catch (e) {
    state.saving = 'error';
    state.saveError = e?.message || 'خطای شبکه';
  }
  renderSaveBox();
}

function reportHtml(r) {
  const bars = r.interest
    .map((row) => {
      const width = row.mean === null ? 0 : Math.max(0, Math.min(100, (row.mean / 5) * 100));
      const extra = row.dont_know ? ` · ${faNum(row.dont_know)} پاسخ «نمی‌دانم»` : '';
      return `<li class="bar-row">
        <span class="bar-label">${esc(row.label_fa)}</span>
        <span class="bar-value">${fmtMean(row.mean)}${extra}</span>
        <span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:${width.toFixed(1)}%"></span></span>
      </li>`;
    })
    .join('');

  const skillCards = r.skill
    .map(
      (s) => `<div class="skill-card">
        <strong>${esc(domainLabel(s.domain))}</strong><span class="skill-band">${esc(s.band_label_fa)}</span>
        <p class="kv">پاسخ‌داده: ${faNum(s.answered)} از ${faNum(s.served)}${s.skipped ? ` · ردشده: ${faNum(s.skipped)}` : ''} · درست: ${faNum(s.correct)}</p>
        <p class="kv">اطمینان این برآورد: ${esc(s.confidence_label_fa)} (از تعداد پاسخ‌های داده‌شده)</p>
      </div>`
    )
    .join('');

  const steps = r.next_steps
    .map(
      (n) => `<div class="step-card">
        <h4>${esc(n.label_fa)}</h4>
        <p class="cell">${esc(n.cell_label_fa)}</p>
        ${n.starter_project_fa ? `<p style="margin:0 0 6px">${esc(n.starter_project_fa)}</p>` : ''}
        ${
          n.roadmap_links?.length
            ? `<p class="kv">مسیر پیشنهادی: ${n.roadmap_links
                .map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`)
                .join(' · ')}</p>`
            : ''
        }
      </div>`
    )
    .join('');

  const ties =
    r.near_ties?.length > 0
      ? `<p class="muted">نزدیک به انتخاب: ${r.near_ties
          .map((t) => `${esc(domainLabel(t.domain))} (${fmtMean(t.mean)})`)
          .join('، ')} — اگر علاقه‌ات به این‌ها نزدیک است، مسیرهایشان را هم ببین.</p>`
      : '';

  const pilot = r.pilot_mode
    ? `<p class="warn">${esc(state.bank.config.pilot_warning_fa || 'نسخهٔ آزمایشی')}</p>`
    : '';

  return `<section class="card">
    <p class="step">گزارش</p>
    <h2>تصویر تو</h2>
    ${pilot}
    <p class="honesty">${esc(r.honesty_fa)}</p>
    <div class="save-box" id="save-box">${saveBoxHtml()}</div>

    <h3>علاقه‌ها</h3>
    <ul class="bars">${bars}</ul>

    <h3>مهارت در حوزه‌های اندازه‌گیری‌شده</h3>
    <div class="skill-grid">${skillCards}</div>

    <h3>قدم‌های بعدی</h3>
    ${ties}
    <div class="steps">${steps}</div>

    <h3>چه چیزی را از این گزارش نگیری</h3>
    <ul class="caveats">${r.caveats_fa.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>

    <div class="actions">
      <button type="button" class="btn" id="print-btn">چاپ یا ذخیرهٔ PDF</button>
      <a class="btn" href="./">همهٔ کوییزها</a>
    </div>
  </section>`;
}

function renderReport() {
  app.innerHTML = reportHtml(state.report);
  window.scrollTo({ top: 0 });
}

app.addEventListener('click', async (e) => {
  if (e.target.closest('#save-retry')) submitReport();
  if (e.target.closest('#print-btn')) window.print();
  if (e.target.closest('#copy-share')) {
    const status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(state.shareUrl || location.href);
      if (status) status.textContent = 'کپی شد.';
    } catch {
      if (status) status.textContent = 'کپی نشد؛ لینک را از نوار آدرس مرورگر کپی کن.';
    }
  }
});

init();
