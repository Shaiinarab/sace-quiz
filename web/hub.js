// Hub page: lists the two-axis diagnostic, the 10 topic quizzes, and optional Google Forms links.
const hub = document.getElementById('hub');

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const faNum = (n) => String(n).replace(/\d/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)]);

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readScore(id) {
  try {
    const raw = localStorage.getItem(`sace-quiz:score:${id}`);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return Number.isFinite(data.correct) && Number.isFinite(data.total) ? data : null;
  } catch {
    return null;
  }
}

async function init() {
  try {
    const [bankRes, quizRes] = await Promise.all([
      fetch('./content/bank.json', { cache: 'no-store' }),
      fetch('./content/quizzes.json', { cache: 'no-store' }),
    ]);
    if (!bankRes.ok || !quizRes.ok) throw new Error('پاسخ نامعتبر از سرور');
    const bank = await bankRes.json();
    const catalog = await quizRes.json();
    render(bank, catalog);
  } catch (e) {
    hub.innerHTML = `<section class="card"><h2>بارگذاری نشد</h2><p>${esc(e.message)}</p>
      <div class="actions"><button type="button" class="btn primary" id="reload-btn">تلاش دوباره</button></div></section>`;
    document.getElementById('reload-btn')?.addEventListener('click', () => location.reload());
  }
}

function render(bank, catalog) {
  const pilot = bank.config.pilot_mode
    ? `<p class="warn">${esc(bank.config.pilot_warning_fa || 'نسخهٔ آزمایشی')}</p>`
    : '';
  const lastReport = readLocal('sace-quiz:last-report-url');
  const google = catalog.google_forms || {};
  const googleKeys = Object.keys(google);

  const cards = catalog.quizzes
    .map((q) => {
      const score = readScore(q.id);
      const count = q.item_ids.length;
      const googleLink = google[q.id]?.form_url
        ? ` · <a href="${esc(google[q.id].form_url)}" target="_blank" rel="noopener">Google Forms</a>`
        : '';
      return `<article class="quiz-card">
        <h3>${esc(q.title_fa)}</h3>
        <p>${esc(q.description_fa)}</p>
        <p class="meta">${faNum(count)} پرسش · حدود ${faNum(q.minutes)} دقیقه${
          score ? ` · آخرین نتیجه: ${faNum(score.correct)} از ${faNum(score.total)}` : ''
        }${googleLink}</p>
        <a class="btn small" href="./quiz.html?q=${encodeURIComponent(q.id)}">شروع کوییز</a>
      </article>`;
    })
    .join('');

  const googleSection = googleKeys.length
    ? `<div class="quiz-grid">${googleKeys
        .map((id) => {
          const g = google[id];
          return `<article class="quiz-card">
            <h3>${esc(g.title_fa || id)}</h3>
            <p>نسخهٔ Google Forms با تصحیح خودکار</p>
            <a class="btn small" href="${esc(g.form_url)}" target="_blank" rel="noopener">باز کردن فرم</a>
          </article>`;
        })
        .join('')}</div>`
    : `<p class="muted">هنوز لینک Google Forms ساخته نشده است. اسکریپت آماده در پوشهٔ <span dir="ltr">google/</span> است و با یک اجرا ۱۰ فرم آزمون‌دار و یک Google Sheet می‌سازد.</p>`;

  hub.innerHTML = `
    ${pilot}
    <section class="card">
      <p class="step">آزمون اصلی</p>
      <h2>تصویر علاقه و مهارت تو</h2>
      <p class="muted">۱۶ پرسش علاقه و ۱۲ پرسش مهارتی در سه حوزه. حدود ۱۵ دقیقه. در پایان یک گزارش دو‌محوری و قدم‌های بعدی می‌گیری.</p>
      <div class="actions">
        <a class="btn primary" href="./diagnostic.html">شروع آزمون دو‌محوری</a>
        ${lastReport ? `<a class="btn" href="${esc(lastReport)}">آخرین گزارش من</a>` : ''}
      </div>
    </section>

    <section class="card">
      <p class="step">۱۰ کوییز موضوعی</p>
      <h2>یک حوزه را جداگانه بسنج</h2>
      <p class="muted">هر کوییز ۶ تا ۱۰ پرسش دارد. در همین مرورگر تصحیح می‌شود و توضیح هر پرسش را نشان می‌دهد.</p>
      <div class="quiz-grid">${cards}</div>
    </section>

    <section class="card">
      <h3>همین کوییزها در Google Forms</h3>
      ${googleSection}
    </section>

    <section class="card">
      <h3>داده‌های تو کجا می‌رود؟</h3>
      <p class="muted">نتیجهٔ کوییزهای موضوعی فقط در همین مرورگر ذخیره می‌شود. گزارش آزمون دو‌محوری هم در مرورگر می‌ماند و در یک لینک قابل اشتراک کد می‌شود؛ اگر مسئول انجمن سرور را فعال کند، با کد کوتاه هم ذخیره می‌شود.</p>
    </section>
  `;
}

init();
