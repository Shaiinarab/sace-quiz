import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../src/bank.js';
import { createApi } from '../server/server.mjs';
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

function memStore() {
  const sessions = new Map();
  return {
    getById(id) {
      return sessions.get(id) || null;
    },
    getByCode(code) {
      for (const row of sessions.values()) if (row.report_code === code) return row;
      return null;
    },
    insert(row) {
      if (sessions.has(row.id)) throw new Error('UNIQUE constraint failed: sessions.id');
      sessions.set(row.id, row);
    },
    get size() {
      return sessions.size;
    },
  };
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

function post(payload, store, origin = '*') {
  const api = createApi({ store, allowedOrigin: origin });
  return api({
    method: 'POST',
    path: '/api/sessions',
    headers: { 'content-type': 'application/json', origin: 'https://web.test' },
    bodyText: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

function get(path, store, origin = '*') {
  const api = createApi({ store, allowedOrigin: origin });
  return api({ method: 'GET', path, headers: { origin: 'https://web.test' } });
}

test('health reports the bank version and store status', async () => {
  const res = await get('/health', memStore());
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.db, true);
  assert.equal(res.body.bank_version, bank.config.bank_version);
});

test('CORS preflight is answered for the configured origin', async () => {
  const api = createApi({ store: memStore(), allowedOrigin: 'https://web.test' });
  const res = await api({ method: 'OPTIONS', path: '/api/sessions', headers: { origin: 'https://web.test' } });
  assert.equal(res.status, 204);
  assert.equal(res.headers['access-control-allow-origin'], 'https://web.test');
});

test('valid submission is stored, graded, and idempotent per session id', async () => {
  const store = memStore();
  const payload = validPayload();

  const res1 = await post(payload, store);
  assert.equal(res1.status, 201);
  const body1 = res1.body;
  assert.equal(body1.ok, true);
  assert.match(body1.report_code, /^[2-9A-HJ-NP-Z]{8}$/);
  assert.equal(body1.report.total_served, 12);
  assert.equal(body1.report.total_answered, 12);
  assert.deepEqual(body1.report.measured_domains, ['core', 'design', 'algo']);
  assert.equal(store.size, 1);
  assert.equal(store.getById(SESSION_ID).answers.length, 12);

  const res2 = await post(payload, store);
  assert.equal(res2.status, 200);
  assert.equal(res2.body.deduplicated, true);
  assert.equal(res2.body.report_code, body1.report_code);
  assert.equal(store.size, 1);
});

test('stored report can be fetched by its code', async () => {
  const store = memStore();
  const created = (await post(validPayload(), store)).body;

  const res = await get(`/api/reports/${created.report_code}`, store);
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.report_code, created.report_code);
  assert.equal(res.body.report.measured_domains.length, 3);

  const missing = await get('/api/reports/ZZZZ9999', store);
  assert.equal(missing.status, 404);
});

test('tampered item order is rejected', async () => {
  const store = memStore();
  const payload = validPayload();
  [payload.answers[0].itemId, payload.answers[1].itemId] = [payload.answers[1].itemId, payload.answers[0].itemId];
  const res = await post(payload, store);
  assert.equal(res.status, 400);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.error.code, 'invalid_item_sequence');
  assert.equal(store.size, 0);
});

test('submission validation rejects bad inputs', async () => {
  const store = memStore();

  let res = await post(validPayload({ consent: false }), store);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'consent_required');

  const short = validPayload();
  short.answers = short.answers.slice(0, 5);
  res = await post(short, store);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'wrong_answer_count');

  const badInterest = validPayload();
  badInterest.interestAnswers[INTEREST_IDS[0]] = 9;
  res = await post(badInterest, store);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'bad_interest_answer');

  const badFam = validPayload();
  badFam.familiarity = { core: 1 };
  res = await post(badFam, store);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'bad_familiarity_domain');

  res = await post('{not json', store);
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'bad_json');

  const api = createApi({ store });
  res = await api({
    method: 'POST',
    path: '/api/sessions',
    headers: { 'content-type': 'text/plain' },
    bodyText: '{}',
  });
  assert.equal(res.status, 415);

  assert.equal(store.size, 0);
});

test('missing store returns 503 instead of crashing', async () => {
  const res = await post(validPayload(), null);
  assert.equal(res.status, 503);
  assert.equal(res.body.error.code, 'storage_unavailable');

  const health = await get('/health', null);
  assert.equal(health.status, 200);
  assert.equal(health.body.db, false);
});

test('unknown routes return 404 JSON', async () => {
  const res = await get('/nope', memStore());
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'not_found');
});
