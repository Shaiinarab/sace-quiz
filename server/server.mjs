// Minimal optional backend for SACE Quiz.
// Runs on any Node >= 18 host with zero dependencies (for example an altare.gg app).
// Stores sessions in a JSON file (DATA_DIR, default ./server/data).
//
// Endpoints:
//   GET  /health                  -> { ok, service, bank_version, db }
//   POST /api/sessions            -> save a finished diagnostic session (idempotent by sessionId)
//   GET  /api/reports/:code       -> fetch a stored report by its 8-char code
//
// The Node server re-grades with the same engine the browser uses and replays the deterministic
// item selection, so a tampered submission is rejected. It is OPTIONAL: the static site works
// without it (reports are local + shareable by URL hash).

import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import bank from '../src/bank.js';
import {
  replayAnswers,
  buildReport,
  validateInterestAnswers,
  scoreInterest,
  selectDomains,
  totalSkillItems,
  EngineError,
} from '../src/engine.js';

const MAX_BODY_CHARS = 32 * 1024;
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const DEGREES = new Set(['undergrad', 'master']);
const YEARS = {
  undergrad: new Set(['1', '2', '3', '4']),
  master: new Set(['m1', 'm2']),
};
const GOALS = new Set(['roadmap', 'self-check', 'project']);

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin || '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
  };
}

function randomCode() {
  const bytes = randomBytes(8);
  let out = '';
  for (const b of bytes) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return out;
}

export function validateSubmission(b, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'bad_body', 'بدنهٔ درخواست معتبر نیست.');
  }
  const { sessionId, consent, consentAt, intake, interestAnswers, familiarity, answers, contact } = body;

  if (typeof sessionId !== 'string' || !/^s_[A-Za-z0-9_-]{8,40}$/.test(sessionId)) {
    throw new HttpError(400, 'bad_session_id', 'شناسهٔ جلسه معتبر نیست.');
  }
  if (consent !== true) {
    throw new HttpError(400, 'consent_required', 'رضایت برای ذخیره لازم است.');
  }
  if (typeof consentAt !== 'string' || Number.isNaN(Date.parse(consentAt))) {
    throw new HttpError(400, 'bad_consent_at', 'زمان رضایت معتبر نیست.');
  }
  if (!intake || typeof intake !== 'object' || Array.isArray(intake)) {
    throw new HttpError(400, 'bad_intake', 'اطلاعات مقطع و سال معتبر نیست.');
  }
  if (!DEGREES.has(intake.degree)) throw new HttpError(400, 'bad_degree', 'مقطع معتبر نیست.');
  if (!YEARS[intake.degree].has(intake.year)) throw new HttpError(400, 'bad_year', 'سال یا ترم معتبر نیست.');
  if (!GOALS.has(intake.goal)) throw new HttpError(400, 'bad_goal', 'هدف معتبر نیست.');

  try {
    validateInterestAnswers(b, interestAnswers);
  } catch (e) {
    if (e instanceof EngineError) throw new HttpError(400, e.code, 'پاسخ‌های علاقه کامل یا معتبر نیستند.');
    throw e;
  }

  const interestResult = scoreInterest(b, interestAnswers);
  const selected = selectDomains(b, interestResult);

  if (!familiarity || typeof familiarity !== 'object' || Array.isArray(familiarity)) {
    throw new HttpError(400, 'bad_familiarity', 'پاسخ آشنایی معتبر نیست.');
  }
  for (const [k, v] of Object.entries(familiarity)) {
    if (!selected.top.includes(k)) throw new HttpError(400, 'bad_familiarity_domain', 'حوزهٔ آشنایی معتبر نیست.');
    if (!Number.isInteger(v) || v < 0 || v > 2) throw new HttpError(400, 'bad_familiarity_value', 'مقدار آشنایی معتبر نیست.');
  }
  for (const d of selected.top) {
    if (!(d in familiarity)) throw new HttpError(400, 'missing_familiarity', 'پاسخ آشنایی یکی از حوزه‌ها نیامده است.');
  }

  if (!Array.isArray(answers)) throw new HttpError(400, 'bad_answers', 'پاسخ‌های مهارتی معتبر نیستند.');
  const expected = totalSkillItems(b, selected.measured);
  if (answers.length !== expected) {
    throw new HttpError(400, 'wrong_answer_count', `تعداد پاسخ‌های مهارتی باید ${expected} باشد.`);
  }
  for (const a of answers) {
    if (!a || typeof a !== 'object' || typeof a.itemId !== 'string') {
      throw new HttpError(400, 'bad_answer', 'ساختار پاسخ مهارتی معتبر نیست.');
    }
    const si = a.selectedIndex;
    if (!(si === null || (Number.isInteger(si) && si >= 0 && si <= 3))) {
      throw new HttpError(400, 'bad_answer', 'گزینهٔ انتخاب‌شده معتبر نیست.');
    }
    if (a.timeMs !== undefined) {
      if (typeof a.timeMs !== 'number' || !Number.isFinite(a.timeMs) || a.timeMs < 0 || a.timeMs > 600000) {
        throw new HttpError(400, 'bad_time', 'زمان پاسخ معتبر نیست.');
      }
    }
    if (a.hintUsed !== undefined && typeof a.hintUsed !== 'boolean') {
      throw new HttpError(400, 'bad_hint', 'مقدار راهنمایی معتبر نیست.');
    }
  }
  if (contact !== undefined && contact !== null) {
    if (typeof contact !== 'string' || contact.length > 200) {
      throw new HttpError(400, 'bad_contact', 'مقدار تماس معتبر نیست.');
    }
  }

  return {
    sessionId,
    consentAt,
    intake: { degree: intake.degree, year: intake.year, goal: intake.goal },
    interestAnswers,
    familiarity,
    answers,
    contact: typeof contact === 'string' ? contact.trim() : '',
  };
}

function handleSubmit(bodyText, headers, store) {
  if (!store) throw new HttpError(503, 'storage_unavailable', 'ذخیره‌سازی سرور فعال نیست.');
  const contentType = String(headers['content-type'] || headers['Content-Type'] || '');
  if (!contentType.includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'نوع محتوا باید application/json باشد.');
  }
  if (typeof bodyText !== 'string' || bodyText.length > MAX_BODY_CHARS) {
    throw new HttpError(413, 'too_large', 'حجم درخواست بیش از حد است.');
  }
  let body;
  try {
    body = JSON.parse(bodyText);
  } catch {
    throw new HttpError(400, 'bad_json', 'JSON نامعتبر است.');
  }

  const clean = validateSubmission(bank, body);

  const existing = store.getById(clean.sessionId);
  if (existing) {
    return {
      ok: true,
      deduplicated: true,
      report_code: existing.report_code,
      report: existing.report,
    };
  }

  const { interestResult, selected, state } = replayAnswers(bank, {
    sessionId: clean.sessionId,
    interestAnswers: clean.interestAnswers,
    answers: clean.answers,
  });

  let reportCode = null;
  for (let attempt = 0; attempt < 5 && !reportCode; attempt++) {
    const candidate = randomCode();
    if (!store.getByCode(candidate)) reportCode = candidate;
  }
  if (!reportCode) throw new HttpError(500, 'code_generation_failed', 'تولید کد گزارش ناموفق بود.');

  const createdAt = new Date().toISOString();
  const report = buildReport(bank, {
    reportCode,
    createdAt,
    intake: clean.intake,
    familiarity: clean.familiarity,
    interestResult,
    selected,
    state,
  });

  store.insert({
    id: clean.sessionId,
    report_code: reportCode,
    created_at: createdAt,
    bank_version: bank.config.bank_version,
    consent_at: clean.consentAt,
    degree: clean.intake.degree,
    year: clean.intake.year,
    goal: clean.intake.goal,
    familiarity: clean.familiarity,
    interest_answers: clean.interestAnswers,
    measured: selected.measured,
    report,
    contact: clean.contact || null,
    answers: state.answers,
  });

  return { ok: true, report_code: reportCode, report };
}

/**
 * Pure request handler, independent of Node's http objects (easy to test).
 * Returns { status, headers, body } where body is a JSON object or null.
 */
export function createApi({ store, allowedOrigin = '*' } = {}) {
  const origin = allowedOrigin || '*';
  const respond = (status, body) => ({
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...corsHeaders(origin),
    },
    body,
  });

  return async function handle({ method, path, headers = {}, bodyText = '' } = {}) {
    if (method === 'OPTIONS') {
      return { status: 204, headers: corsHeaders(origin), body: null };
    }
    try {
      if (method === 'GET' && (path === '/health' || path === '/api/health')) {
        return respond(200, {
          ok: true,
          service: 'sace-quiz-api',
          bank_version: bank.config.bank_version,
          db: Boolean(store),
        });
      }
      if (method === 'POST' && path === '/api/sessions') {
        const body = handleSubmit(bodyText, headers, store);
        return respond(body.deduplicated ? 200 : 201, body);
      }
      const match = /^\/api\/reports\/([A-Za-z0-9]{8})$/.exec(path);
      if (method === 'GET' && match) {
        if (!store) throw new HttpError(503, 'storage_unavailable', 'ذخیره‌سازی سرور فعال نیست.');
        const row = store.getByCode(match[1].toUpperCase());
        if (!row) throw new HttpError(404, 'report_not_found', 'گزارشی با این کد پیدا نشد.');
        return respond(200, { ok: true, report_code: row.report_code, report: row.report });
      }
      return respond(404, { ok: false, error: { code: 'not_found', message: 'مسیر پیدا نشد.' } });
    } catch (err) {
      if (err instanceof HttpError) {
        return respond(err.status, { ok: false, error: { code: err.code, message: err.message } });
      }
      if (err instanceof EngineError) {
        return respond(400, {
          ok: false,
          error: { code: err.code, message: 'پاسخ‌های ارسالی با ترتیب کوییز مطابقت ندارند.' },
        });
      }
      console.error('sace-quiz-api error', err);
      return respond(500, { ok: false, error: { code: 'internal', message: 'خطای داخلی سرور.' } });
    }
  };
}

/** JSON-file store. Fine for one process and a pilot's volume. */
export function createFileStore(dataDir) {
  mkdirSync(dataDir, { recursive: true });
  const file = join(dataDir, 'sessions.json');
  let sessions = {};
  if (existsSync(file)) {
    try {
      sessions = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      throw new Error(`Cannot parse ${file}; fix or move it before starting the server.`);
    }
  }
  const save = () => {
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(sessions));
    renameSync(tmp, file);
  };
  return {
    getById(id) {
      return sessions[id] || null;
    },
    getByCode(code) {
      for (const row of Object.values(sessions)) {
        if (row.report_code === code) return row;
      }
      return null;
    },
    insert(row) {
      if (sessions[row.id]) throw new Error('duplicate session id');
      sessions[row.id] = row;
      save();
    },
  };
}

export function startServer({ port = Number(process.env.PORT || 8787), host = process.env.HOST || '0.0.0.0', dataDir, allowedOrigin } = {}) {
  const dir = dataDir || resolve(dirname(fileURLToPath(import.meta.url)), 'data');
  const store = createFileStore(dir);
  const api = createApi({ store, allowedOrigin: allowedOrigin || process.env.ALLOWED_ORIGIN || '*' });
  const server = createServer(async (req, res) => {
    let bodyText = '';
    for await (const chunk of req) bodyText += chunk;
    const r = await api({
      method: req.method,
      path: new URL(req.url, 'http://localhost').pathname,
      headers: req.headers,
      bodyText,
    });
    res.writeHead(r.status, r.headers);
    res.end(r.body === null ? '' : JSON.stringify(r.body));
  });
  server.listen(port, host, () => {
    console.log(`sace-quiz API on http://${host}:${port} (data: ${dir})`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
