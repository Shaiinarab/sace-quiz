// Minimal backend for the quiz on Cloudflare Workers + D1.
// Endpoints:
//   GET  /health
//   POST /api/sessions            save a finished session (idempotent by sessionId)
//   GET  /api/reports/:code       fetch a stored report by its short code
//
// All grading is recomputed here with the same engine the browser uses;
// item order is replayed and checked, so a tampered submission is rejected.

import bank from '../../src/bank.js';
import {
  replayAnswers,
  buildReport,
  validateInterestAnswers,
  scoreInterest,
  selectDomains,
  totalSkillItems,
  EngineError,
} from '../../src/engine.js';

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

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
  };
}

function json(data, status, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...corsHeaders(env),
      ...extraHeaders,
    },
  });
}

function randomCode(length = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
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

async function handleSubmit(request, env, originEnv) {
  if (!env.DB) throw new HttpError(503, 'storage_unavailable', 'ذخیره‌سازی سرور فعال نیست.');
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new HttpError(415, 'unsupported_media_type', 'نوع محتوا باید application/json باشد.');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) throw new HttpError(413, 'too_large', 'حجم درخواست بیش از حد است.');

  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'bad_json', 'JSON نامعتبر است.');
  }

  const clean = validateSubmission(bank, body);

  const existing = await env.DB.prepare(
    'SELECT report_code, report_json FROM sessions WHERE id = ?'
  )
    .bind(clean.sessionId)
    .first();
  if (existing) {
    return json(
      {
        ok: true,
        deduplicated: true,
        report_code: existing.report_code,
        report: JSON.parse(existing.report_json),
      },
      200,
      env
    );
  }

  const { interestResult, selected, state } = replayAnswers(bank, {
    sessionId: clean.sessionId,
    interestAnswers: clean.interestAnswers,
    answers: clean.answers,
  });

  let reportCode = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = randomCode(8);
    const clash = await env.DB.prepare('SELECT report_code FROM sessions WHERE report_code = ?')
      .bind(candidate)
      .first();
    if (!clash) {
      reportCode = candidate;
      break;
    }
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

  const inserts = [
    env.DB.prepare(
      `INSERT INTO sessions
        (id, report_code, created_at, bank_version, consent_at, degree, year, goal,
         familiarity_json, interest_json, measured_json, report_json, contact)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      clean.sessionId,
      reportCode,
      createdAt,
      bank.config.bank_version,
      clean.consentAt,
      clean.intake.degree,
      clean.intake.year,
      clean.intake.goal,
      JSON.stringify(clean.familiarity),
      JSON.stringify(clean.interestAnswers),
      JSON.stringify(selected.measured),
      JSON.stringify(report),
      clean.contact || null
    ),
    ...state.answers.map((a, i) =>
      env.DB.prepare(
        `INSERT INTO answers
          (session_id, order_index, domain_id, item_id, difficulty, selected_index, correct,
           skipped, time_ms, target_before, target_after, hint_used)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        clean.sessionId,
        i,
        a.domainId,
        a.itemId,
        a.difficulty,
        a.selectedIndex,
        a.correct === null ? null : a.correct ? 1 : 0,
        a.skipped ? 1 : 0,
        a.timeMs,
        a.targetBefore,
        a.targetAfter,
        a.hintUsed ? 1 : 0
      )
    ),
  ];
  await env.DB.batch(inserts);

  return json({ ok: true, report_code: reportCode, report }, 201, env);
}

async function handleGetReport(code, env, originEnv) {
  if (!env.DB) throw new HttpError(503, 'storage_unavailable', 'ذخیره‌سازی سرور فعال نیست.');
  const row = await env.DB.prepare('SELECT report_code, report_json FROM sessions WHERE report_code = ?')
    .bind(code)
    .first();
  if (!row) throw new HttpError(404, 'report_not_found', 'گزارشی با این کد پیدا نشد.');
  return json({ ok: true, report_code: row.report_code, report: JSON.parse(row.report_json) }, 200, env);
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    try {
      if (request.method === 'GET' && (path === '/health' || path === '/api/health')) {
        return json(
          {
            ok: true,
            service: 'quizz-api',
            bank_version: bank.config.bank_version,
            db: Boolean(env.DB),
          },
          200,
          env
        );
      }
      if (request.method === 'POST' && path === '/api/sessions') {
        return await handleSubmit(request, env, env);
      }
      const match = path.match(/^\/api\/reports\/([A-Za-z0-9]{8})$/);
      if (request.method === 'GET' && match) {
        return await handleGetReport(match[1].toUpperCase(), env, env);
      }
      return json({ ok: false, error: { code: 'not_found', message: 'مسیر پیدا نشد.' } }, 404, env);
    } catch (err) {
      if (err instanceof HttpError) {
        return json({ ok: false, error: { code: err.code, message: err.message } }, err.status, env);
      }
      if (err instanceof EngineError) {
        return json({ ok: false, error: { code: err.code, message: 'پاسخ‌های ارسالی با ترتیب کوییز مطابقت ندارند.' } }, 400, env);
      }
      console.error('quizz-api error', err);
      return json({ ok: false, error: { code: 'internal', message: 'خطای داخلی سرور.' } }, 500, env);
    }
  },
};
