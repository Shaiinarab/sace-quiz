import test from 'node:test';
import assert from 'node:assert/strict';
import bank from '../src/bank.js';
import {
  scoreInterest,
  selectDomains,
  initSkillState,
  pickNext,
  applyAnswer,
  totalSkillItems,
  skillSummary,
  buildReport,
  replayAnswers,
  validateInterestAnswers,
  bandFor,
  confidenceFor,
  activeInterestItems,
  activeDomains,
  servableItems,
  EngineError,
} from '../src/engine.js';

const INTEREST_IDS = activeInterestItems(bank).map((i) => i.id);

function allInterest(value = 4) {
  return Object.fromEntries(INTEREST_IDS.map((id) => [id, value]));
}

function interestsWith(overrides) {
  const answers = allInterest(3);
  for (const [domain, value] of Object.entries(overrides)) {
    for (const it of activeInterestItems(bank).filter((i) => i.domain_id === domain)) {
      answers[it.id] = value;
    }
  }
  return answers;
}

function simulate({ interestAnswers = allInterest(4), strategy = (item) => item.answer_index, sessionId = 's_test_session_01' } = {}) {
  const interestResult = scoreInterest(bank, interestAnswers);
  const selected = selectDomains(bank, interestResult);
  const state = initSkillState(bank, selected.measured);
  const total = totalSkillItems(bank, selected.measured);
  const payloadAnswers = [];
  const items = [];
  for (let i = 0; i < total; i++) {
    const item = pickNext(bank, state, sessionId);
    assert.ok(item, `engine ran out of items at ${i}`);
    const selectedIndex = strategy(item, i);
    applyAnswer(bank, state, item, selectedIndex, 1000, false);
    payloadAnswers.push({ itemId: item.id, selectedIndex, timeMs: 1000, hintUsed: false });
    items.push(item);
  }
  return { interestResult, selected, state, payloadAnswers, items };
}

test('band and confidence boundaries', () => {
  assert.equal(bandFor(0), 'foundation');
  assert.equal(bandFor(1), 'foundation');
  assert.equal(bandFor(2), 'developing');
  assert.equal(bandFor(3), 'working');
  assert.equal(bandFor(4), 'strong');
  assert.equal(bandFor(5), 'advanced');
  assert.equal(confidenceFor(0), 'none');
  assert.equal(confidenceFor(1), 'low');
  assert.equal(confidenceFor(2), 'low');
  assert.equal(confidenceFor(3), 'medium');
  assert.equal(confidenceFor(4), 'medium');
  assert.equal(confidenceFor(5), 'higher');
});

test('interest scoring excludes dont-know and missing answers', () => {
  const answers = allInterest(3);
  const coreIds = activeInterestItems(bank).filter((i) => i.domain_id === 'core').map((i) => i.id);
  answers[coreIds[0]] = 5;
  answers[coreIds[1]] = null;
  delete answers[INTEREST_IDS[2]];
  const result = scoreInterest(bank, answers);
  const core = result.byDomain.core;
  assert.equal(core.mean, 5);
  assert.equal(core.answered, 1);
  assert.equal(core.dont_know, 1);
  assert.equal(result.domains.length, 8);
});

test('selectDomains chooses core plus top two by mean, with tie-breaks and near-ties', () => {
  const tie = selectDomains(bank, scoreInterest(bank, allInterest(4)));
  assert.deepEqual(tie.measured, ['core', 'design', 'algo']);
  assert.deepEqual(tie.top, ['design', 'algo']);

  const clear = selectDomains(bank, scoreInterest(bank, interestsWith({ data_ai: 5, systems: 2 })));
  assert.deepEqual(clear.measured, ['core', 'data_ai', 'design']);
  assert.deepEqual(clear.top, ['data_ai', 'design']);

  const near = selectDomains(bank, scoreInterest(bank, interestsWith({ design: 5, algo: 5, data_ai: 5 })));
  assert.deepEqual(near.top, ['design', 'algo']);
  assert.ok(near.nearTies.some((t) => t.domain === 'data_ai'));
});

test('all-correct run climbs the staircase and reaches advanced', () => {
  const { state, items } = simulate();
  assert.equal(state.answers.length, 12);
  assert.deepEqual(state.measuredDomains, ['core', 'design', 'algo']);
  for (const d of state.measuredDomains) {
    const served = items.filter((i) => i.domain_id === d);
    assert.equal(served.length, 4);
    assert.deepEqual(served.map((i) => i.difficulty), [2, 3, 4, 5]);
    assert.equal(state.perDomain[d].bestCorrect, 5);
    assert.equal(state.perDomain[d].target, 6);
  }
  const summary = skillSummary(bank, state);
  for (const s of summary) {
    assert.equal(s.band, 'advanced');
    assert.equal(s.answered, 4);
    assert.equal(s.confidence, 'medium');
  }
});

test('all-wrong run drops to foundation and clamps target at 1', () => {
  const { state } = simulate({ strategy: (item) => (item.answer_index + 1) % 4 });
  for (const d of state.measuredDomains) {
    const pd = state.perDomain[d];
    assert.equal(pd.target, 1);
    assert.equal(pd.correct, 0);
    assert.equal(pd.bestCorrect, 0);
    assert.equal(pd.served, 4);
  }
  const summary = skillSummary(bank, state);
  for (const s of summary) {
    assert.equal(s.band, 'foundation');
    assert.equal(s.correct, 0);
  }
});

test('skip keeps the target unchanged and reduces confidence', () => {
  const interestAnswers = allInterest(4);
  const interestResult = scoreInterest(bank, interestAnswers);
  const selected = selectDomains(bank, interestResult);
  const state = initSkillState(bank, selected.measured);
  const first = pickNext(bank, state, 's_test_session_01');
  assert.equal(first.difficulty, 2);
  applyAnswer(bank, state, first, null, 0, false);
  assert.equal(state.perDomain[first.domain_id].target, 2);
  assert.equal(state.perDomain[first.domain_id].skipped, 1);
  assert.equal(state.perDomain[first.domain_id].answered, 0);
  assert.equal(state.answers[0].correct, null);
  assert.equal(state.answers[0].targetAfter, 2);
  const next = pickNext(bank, state, 's_test_session_01');
  assert.notEqual(next.id, first.id);
  assert.equal(confidenceFor(state.perDomain[first.domain_id].answered), 'none');
});

test('selection is deterministic for a session id', () => {
  const a = simulate({ sessionId: 's_same_session_01' });
  const b = simulate({ sessionId: 's_same_session_01' });
  assert.deepEqual(a.items.map((i) => i.id), b.items.map((i) => i.id));
});

test('replay accepts the exact served order and rejects tampering', () => {
  const { payloadAnswers } = simulate();
  const replayed = replayAnswers(bank, {
    sessionId: 's_test_session_01',
    interestAnswers: allInterest(4),
    answers: payloadAnswers,
  });
  assert.equal(replayed.state.answers.length, 12);

  const swapped = payloadAnswers.map((a) => ({ ...a }));
  [swapped[0].itemId, swapped[1].itemId] = [swapped[1].itemId, swapped[0].itemId];
  assert.throws(
    () => replayAnswers(bank, { sessionId: 's_test_session_01', interestAnswers: allInterest(4), answers: swapped }),
    (e) => e instanceof EngineError && e.code === 'invalid_item_sequence'
  );

  assert.throws(
    () => replayAnswers(bank, { sessionId: 's_test_session_01', interestAnswers: allInterest(4), answers: payloadAnswers.slice(0, 11) }),
    (e) => e instanceof EngineError && e.code === 'wrong_answer_count'
  );
});

test('validateInterestAnswers enforces every item and the 1..5 scale', () => {
  validateInterestAnswers(bank, { ...allInterest(3), [INTEREST_IDS[0]]: null });
  const missing = allInterest(3);
  delete missing[INTEREST_IDS[0]];
  assert.throws(() => validateInterestAnswers(bank, missing), (e) => e.code === 'missing_interest_answer');
  assert.throws(() => validateInterestAnswers(bank, { ...allInterest(3), [INTEREST_IDS[0]]: 6 }), (e) => e.code === 'bad_interest_answer');
  assert.throws(() => validateInterestAnswers(bank, { ...allInterest(3), [INTEREST_IDS[0]]: 2.5 }), (e) => e.code === 'bad_interest_answer');
});

test('buildReport contains the two-axis report and next steps', () => {
  const { interestResult, selected, state } = simulate({
    interestAnswers: interestsWith({ design: 5, algo: 5, data_ai: 5 }),
  });
  const report = buildReport(bank, {
    reportCode: 'ABCD2345',
    createdAt: '2026-12-31T00:00:00.000Z',
    intake: { degree: 'undergrad', year: '3', goal: 'roadmap' },
    familiarity: { design: 1, algo: 2 },
    interestResult,
    selected,
    state,
  });
  assert.equal(report.interest.length, 8);
  assert.equal(report.skill.length, 3);
  assert.equal(report.next_steps.length, 3);
  assert.equal(report.total_served, 12);
  assert.equal(report.total_answered, 12);
  assert.match(report.honesty_fa, /۱۲/);
  assert.equal(report.next_steps[0].domain, 'core');
  assert.ok(report.next_steps[0].roadmap_links.length > 0);
  assert.ok(report.next_steps[1].starter_project_fa);
  assert.equal(report.next_steps[1].familiarity_label_fa, 'کمی');
  assert.ok(report.near_ties.some((t) => t.domain === 'data_ai'));
  assert.equal(report.pilot_mode, true);
  for (const s of report.skill) assert.equal(s.band, 'advanced');
});

test('bank has enough servable items per active domain', () => {
  const pool = servableItems(bank);
  for (const d of activeDomains(bank)) {
    const count = pool.filter((i) => i.domain_id === d.id).length;
    assert.ok(count >= 6, `${d.id} has ${count} servable items`);
  }
});
