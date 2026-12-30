import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../src/bank.js';
import worker from '../worker/src/index.js';
import {
  activeInterestItems,
  scoreInterest,
  selectDomains,
  initSkillState,
  pickNext,
  applyAnswer,
  totalSkillItems,
} from '../src/engine.js';

const SESSION_ID = 's_test_session_01';
const INTEREST_IDS = activeInterestItems(bank).map((i) => i.id);

class FakeStatement {
  constructor(db, sql, args = []) {
    this.db = db;
    this.sql = sql;
    this.args = args;
  }
  bind(...args) {
    return new FakeStatement(this.db, this.sql, args);
  }
  async first() {
    return this.db.queryFirst(this.sql, this.args);
  }
  async run() {
    return this.db.execute(this.sql, this.args);
  }
}

class FakeD1 {
  constructor() {
    this.sessions = new Map();
    this.answers = [];
  }
  prepare(sql) {
    return new FakeStatement(this, sql);
  }
  async queryFirst(sql, args) {
    if (sql.includes('WHERE id = ?')) {
      const row = this.sessions.get(args[0]);
      return row ? { report_code: row.report_code, report_json: JSON.stringify(row.report) } : null;
    }
    if (sql.includes('WHERE report_code = ?')) {
      for (const row of this.sessions.values()) {
        if (row.report_code === args[0]) return { report_code: row.report_code, report_json: JSON.stringify(row.report) };
      }
      return null;
    }
    throw new Error(`FakeD1: unsupported query: ${sql}`);
  }
  async execute(sql, args) {
    if (sql.startsWith('INSERT INTO sessions')) {
      const [id, report_code, created_at, bank_version, consent_at, degree, year, goal, familiarity_json, interest_json, measured_json, report_json, contact] = args;
      if (this.sessions.has(id)) throw new Error('UNIQUE constraint failed: sessions.id');
      this.sessions.set(id, {
        id, report_code, created_at, bank_version, consent_at, degree, year, goal,
        familiarity_json, interest_json, measured_json, report: JSON.parse(report_json), contact,
      });
      return { success: true };
    }
    if (sql.startsWith('INSERT INTO answers')) {
      this.answers.push(args);
      return { success: true };
    }
    throw new Error(`FakeD1: unsupported statement: ${sql}`);
  }
  async batch(statements) {
    const out = [];
    for (const s of statements) out.push(await s.run());
    return out;
  }
}

function validPayload(overrides = {}) {
  const interestAnswers = Object.fromEntries(INTEREST_IDS.map((id) => [id, 4]));
  const interestResult = scoreInterest(bank, interestAnswers);
  const selected = selectDomains(bank, interestResult);
  const state = initSkillState(bank, selected.measured);
  const answers = [];
  const total = totalSkillItems(bank, selected.measured);
  for (let i = 0; i < total; i++) {
    const item = pickNext(bank, state, SESSION_ID);
    const selectedIndex = item.answer_index;
    applyAnswer(bank, state, item, selectedIndex, 1500, false);
    answers.push({ itemId: item.id, selectedIndex, timeMs: 1500, hintUsed: false });
  }
  return {
    sessionId: SESSION_ID,
    consent: true,
    consentAt: '2026-12-31T10:00:00.000Z',
    intake: { degree: 'undergrad', year: '3', goal: 'roadmap' },
    interestAnswers,
    familiarity: Object.fromEntries(selected.top.map((d) => [d, 1])),
    answers,
    ...overrides,
  };
}

function post(payload, db, origin = '*') {
  return worker.fetch(
    new Request('https://api.test/api/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://web.test' },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    }),
    { DB: db, ALLOWED_ORIGIN: origin }
  );
}

test('health reports the bank version and database binding', async () => {
  const db = new FakeD1();
  const res = await worker.fetch(new Request('https://api.test/health'), { DB: db });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.db, true);
  assert.equal(body.bank_version, bank.config.bank_version);
});

test('CORS preflight is answered for the configured origin', async () => {
  const res = await worker.fetch(
    new Request('https://api.test/api/sessions', { method: 'OPTIONS', headers: { origin: 'https://web.test' } }),
    { DB: new FakeD1(), ALLOWED_ORIGIN: 'https://web.test' }
  );
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://web.test');
});

test('valid submission is stored, graded, and idempotent per session id', async () => {
  const db = new FakeD1();
  const payload = validPayload();

  const res1 = await post(payload, db);
  assert.equal(res1.status, 201);
  const body1 = await res1.json();
  assert.equal(body1.ok, true);
  assert.match(body1.report_code, /^[2-9A-HJ-NP-Z]{8}$/);
  assert.equal(body1.report.total_served, 12);
  assert.equal(body1.report.total_answered, 12);
  assert.deepEqual(body1.report.measured_domains, ['core', 'design', 'algo']);
  assert.equal(db.sessions.size, 1);
  assert.equal(db.answers.length, 12);
  assert.equal(db.answers[0][1], 0);
  assert.equal(db.answers[11][1], 11);
  for (const s of body1.report.skill) {
    assert.equal(s.band, 'advanced');
    assert.equal(s.correct, 4);
  }

  const res2 = await post(payload, db);
  assert.equal(res2.status, 200);
  const body2 = await res2.json();
  assert.equal(body2.deduplicated, true);
  assert.equal(body2.report_code, body1.report_code);
  assert.equal(db.sessions.size, 1);
  assert.equal(db.answers.length, 12);
});

test('stored report can be fetched by its code', async () => {
  const db = new FakeD1();
  const payload = validPayload();
  const created = await (await post(payload, db)).json();

  const res = await worker.fetch(new Request(`https://api.test/api/reports/${created.report_code}`), { DB: db });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.report_code, created.report_code);
  assert.equal(body.report.measured_domains.length, 3);

  const missing = await worker.fetch(new Request('https://api.test/api/reports/ZZZZ9999'), { DB: db });
  assert.equal(missing.status, 404);
});

test('tampered item order is rejected', async () => {
  const db = new FakeD1();
  const payload = validPayload();
  [payload.answers[0].itemId, payload.answers[1].itemId] = [payload.answers[1].itemId, payload.answers[0].itemId];
  const res = await post(payload, db);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.error.code, 'invalid_item_sequence');
  assert.equal(db.sessions.size, 0);
});

test('submission validation rejects bad inputs', async () => {
  const db = new FakeD1();

  const noConsent = validPayload({ consent: false });
  let res = await post(noConsent, db);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'consent_required');

  const short = validPayload();
  short.answers = short.answers.slice(0, 5);
  res = await post(short, db);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'wrong_answer_count');

  const badInterest = validPayload();
  badInterest.interestAnswers[INTEREST_IDS[0]] = 9;
  res = await post(badInterest, db);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'bad_interest_answer');

  const badFam = validPayload();
  badFam.familiarity = { core: 1 };
  res = await post(badFam, db);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'bad_familiarity_domain');

  const badJson = await post('{not json', db);
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).error.code, 'bad_json');

  const badType = await worker.fetch(
    new Request('https://api.test/api/sessions', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }),
    { DB: db }
  );
  assert.equal(badType.status, 415);

  assert.equal(db.sessions.size, 0);
});

test('missing database binding returns 503 instead of crashing', async () => {
  const res = await post(validPayload(), undefined);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, 'storage_unavailable');

  const health = await worker.fetch(new Request('https://api.test/health'), {});
  assert.equal(health.status, 200);
  assert.equal((await health.json()).db, false);
});

test('unknown routes return 404 JSON', async () => {
  const res = await worker.fetch(new Request('https://api.test/nope'), { DB: new FakeD1() });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'not_found');
});
