// Pure quiz engine shared by the browser app and the Cloudflare Worker.
// No DOM, no network, no storage. Keep every function deterministic:
// the Worker replays the same selection and checks the submitted item order.

export class EngineError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const BAND_LABELS_FA = {
  foundation: 'پایه',
  developing: 'در حال شکل‌گیری',
  working: 'کاربردی',
  strong: 'قوی',
  advanced: 'پیشرفته',
};

export const CONFIDENCE_LABELS_FA = {
  none: 'بی‌پاسخ',
  low: 'کم',
  medium: 'متوسط',
  higher: 'نسبتاً خوب',
};

export const CROSS_LABELS_FA = {
  explore: 'کنجکاوی، بدون تجربهٔ کافی → اول یک پروژهٔ کوچک',
  go_deep: 'مسیر طبیعی تو → عمیق‌تر شو',
  later: 'فعلاً در اولویت نیست',
  hidden_strength: 'نقطهٔ قوت پنهان → شاید ارزش امتحان کردن داشته باشد',
};

export const FAMILIARITY_LABELS_FA = ['تا حالا امتحان نکرده‌ام', 'کمی', 'درس یا پروژه داشته‌ام'];

export function round2(n) {
  return Math.round(n * 100) / 100;
}

/** Persian digits for display text inside the shared engine. */
export function faDigits(n) {
  return String(n).replace(/\d/g, (ch) => '۰۱۲۳۴۵۶۷۸۹'[Number(ch)]);
}

/** Items the app may serve: published, plus draft items only in pilot mode. */
export function servableItems(bank) {
  const pilot = bank.config.pilot_mode === true;
  return bank.items.filter(
    (i) => i.status === 'published' || (pilot && i.status === 'draft')
  );
}

export function activeDomains(bank) {
  return bank.domains.filter((d) => d.active !== false);
}

export function activeInterestItems(bank) {
  return bank.interestItems.filter((i) => i.active !== false);
}

/** FNV-1a 32-bit hash. Deterministic tie-breaker for item selection. */
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function bandFor(bestCorrect) {
  if (bestCorrect >= 5) return 'advanced';
  if (bestCorrect === 4) return 'strong';
  if (bestCorrect === 3) return 'working';
  if (bestCorrect === 2) return 'developing';
  return 'foundation';
}

export function confidenceFor(answered) {
  if (answered <= 0) return 'none';
  if (answered <= 2) return 'low';
  if (answered <= 4) return 'medium';
  return 'higher';
}

/**
 * Interest axis.
 * answers: { [interestItemId]: 1..5 | null }  (null = "I don't know / haven't tried")
 */
export function scoreInterest(bank, answers = {}) {
  const [min, max] = bank.config.interest_scale ?? [1, 5];
  const domains = activeDomains(bank);
  const acc = new Map(domains.map((d) => [d.id, { values: [], dont_know: 0 }]));

  for (const item of activeInterestItems(bank)) {
    if (!(item.id in answers)) continue;
    const v = answers[item.id];
    const bucket = acc.get(item.domain_id);
    if (!bucket) continue;
    if (v === null || v === 'dont_know') {
      bucket.dont_know += 1;
    } else if (Number.isInteger(v) && v >= min && v <= max) {
      bucket.values.push(v);
    }
  }

  const byDomain = {};
  const list = domains.map((d) => {
    const b = acc.get(d.id);
    const mean = b.values.length
      ? round2(b.values.reduce((s, x) => s + x, 0) / b.values.length)
      : null;
    const row = {
      domain: d.id,
      label_fa: d.label_fa,
      mean,
      answered: b.values.length,
      dont_know: b.dont_know,
    };
    byDomain[d.id] = row;
    return row;
  });

  return { domains: list, byDomain };
}

/**
 * Pick measured domains: core + top N other domains by interest mean.
 * Ties and near-ties are recorded so the report can say the choice was close.
 */
export function selectDomains(bank, interestResult) {
  const order = activeDomains(bank).map((d) => d.id);
  const core = bank.config.core_domain ?? 'core';
  const extra = bank.config.extra_measured_domains ?? 2;
  const others = order.filter((id) => id !== core);

  const scored = others.map((id) => ({
    id,
    mean: interestResult.byDomain[id]?.mean ?? null,
  }));
  scored.sort((a, b) => {
    if (a.mean === null && b.mean === null) return order.indexOf(a.id) - order.indexOf(b.id);
    if (a.mean === null) return 1;
    if (b.mean === null) return -1;
    return b.mean - a.mean || order.indexOf(a.id) - order.indexOf(b.id);
  });

  const top = scored.slice(0, extra).map((x) => x.id);
  const lastMean = scored[extra - 1]?.mean ?? null;
  const nearTies = scored
    .slice(extra)
    .filter((x) => x.mean !== null && lastMean !== null && round2(lastMean - x.mean) <= 0.5)
    .map((x) => ({ domain: x.id, mean: x.mean }));

  const measured = order.includes(core) ? [core, ...top] : top;
  return { measured, top, nearTies };
}

export function initSkillState(bank, measuredDomains) {
  const perDomain = {};
  for (const d of measuredDomains) {
    perDomain[d] = {
      target: bank.config.skill_start_difficulty ?? 2,
      served: 0,
      answered: 0,
      correct: 0,
      skipped: 0,
      bestCorrect: 0,
    };
  }
  return { measuredDomains: [...measuredDomains], perDomain, servedIds: [], answers: [] };
}

function chooseClosest(available, target, sessionId) {
  const desired = Math.min(Math.max(target, 1), 5);
  return available
    .map((item) => ({
      item,
      dist: Math.abs(item.difficulty - desired),
      hash: hash32(`${sessionId}|${item.id}`),
    }))
    .sort(
      (a, b) =>
        a.dist - b.dist ||
        a.hash - b.hash ||
        (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0)
    )[0].item;
}

/**
 * Next item: round-robin over measured domains (fewest served first),
 * within a domain the unused item closest to the domain's staircase target.
 */
export function pickNext(bank, state, sessionId) {
  const perDomainCount = bank.config.items_per_domain ?? 4;
  const pool = servableItems(bank);
  const candidates = state.measuredDomains.filter(
    (d) => state.perDomain[d].served < perDomainCount
  );
  if (candidates.length === 0) return null;

  const minServed = Math.min(...candidates.map((d) => state.perDomain[d].served));
  const domain = candidates.find((d) => state.perDomain[d].served === minServed);
  const available = pool.filter(
    (i) => i.domain_id === domain && !state.servedIds.includes(i.id)
  );
  if (available.length > 0) {
    return chooseClosest(available, state.perDomain[domain].target, sessionId);
  }
  // Bank shortage: fall back to any measured domain that still has unused items.
  for (const d of state.measuredDomains) {
    const alt = pool.filter((i) => i.domain_id === d && !state.servedIds.includes(i.id));
    if (alt.length > 0) {
      return chooseClosest(alt, state.perDomain[d].target, sessionId);
    }
  }
  return null;
}

/**
 * Apply one answer. selectedIndex === null means skipped.
 * Returns the recorded answer row.
 */
export function applyAnswer(bank, state, item, selectedIndex, timeMs = 0, hintUsed = false) {
  const pd = state.perDomain[item.domain_id];
  if (!pd) throw new EngineError('unknown_domain', `Domain ${item.domain_id} is not measured.`);
  const targetBefore = pd.target;
  const skipped = selectedIndex === null || selectedIndex === undefined;
  let correct = null;

  if (!skipped) {
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
      throw new EngineError('bad_answer', 'selectedIndex must be 0..3 or null.');
    }
    correct = selectedIndex === item.answer_index;
    pd.target = Math.min(6, Math.max(1, pd.target + (correct ? 1 : -1)));
    pd.answered += 1;
    if (correct) {
      pd.correct += 1;
      pd.bestCorrect = Math.max(pd.bestCorrect, item.difficulty);
    }
  } else {
    pd.skipped += 1;
  }
  pd.served += 1;
  state.servedIds.push(item.id);

  const record = {
    itemId: item.id,
    domainId: item.domain_id,
    difficulty: item.difficulty,
    selectedIndex: skipped ? null : selectedIndex,
    correct,
    skipped,
    timeMs: Number.isFinite(timeMs) ? Math.max(0, Math.round(timeMs)) : 0,
    targetBefore,
    targetAfter: pd.target,
    hintUsed: !!hintUsed,
  };
  state.answers.push(record);
  return record;
}

export function totalSkillItems(bank, measuredDomains) {
  return (bank.config.items_per_domain ?? 4) * measuredDomains.length;
}

export function skillSummary(bank, state) {
  return state.measuredDomains.map((domain) => {
    const pd = state.perDomain[domain];
    const band = bandFor(pd.bestCorrect);
    const confidence = confidenceFor(pd.answered);
    return {
      domain,
      served: pd.served,
      answered: pd.answered,
      correct: pd.correct,
      skipped: pd.skipped,
      best_correct: pd.bestCorrect,
      band,
      band_label_fa: BAND_LABELS_FA[band],
      confidence,
      confidence_label_fa: CONFIDENCE_LABELS_FA[confidence],
    };
  });
}

function crossCell(interestMean, band, threshold) {
  const interestHigh = interestMean !== null && interestMean >= threshold;
  const skillHigh = ['working', 'strong', 'advanced'].includes(band);
  let key = 'later';
  if (interestHigh && skillHigh) key = 'go_deep';
  else if (interestHigh) key = 'explore';
  else if (skillHigh) key = 'hidden_strength';
  return { key, label_fa: CROSS_LABELS_FA[key], interest_high: interestHigh, skill_high: skillHigh };
}

/**
 * Build the canonical report from a finished state.
 * interestResult / selected come from scoreInterest / selectDomains.
 */
export function buildReport(bank, input) {
  const { reportCode, createdAt, intake, familiarity = {}, interestResult, selected, state } = input;
  const threshold = bank.config.interest_high_threshold ?? 3.5;
  const domainById = new Map(activeDomains(bank).map((d) => [d.id, d]));
  const skill = skillSummary(bank, state);
  const skillByDomain = new Map(skill.map((s) => [s.domain, s]));

  const cross = skill.map((s) => {
    const d = domainById.get(s.domain);
    const interestMean = interestResult.byDomain[s.domain]?.mean ?? null;
    const cell = crossCell(interestMean, s.band, threshold);
    return {
      domain: s.domain,
      label_fa: d?.label_fa ?? s.domain,
      interest_mean: interestMean,
      skill_band: s.band,
      skill_band_label_fa: s.band_label_fa,
      cell_key: cell.key,
      cell_label_fa: cell.label_fa,
      interest_high: cell.interest_high,
      skill_high: cell.skill_high,
    };
  });

  const nextSteps = selected.measured.map((domain) => {
    const d = domainById.get(domain);
    const s = skillByDomain.get(domain);
    const interestMean = interestResult.byDomain[domain]?.mean ?? null;
    const cell = crossCell(interestMean, s.band, threshold);
    return {
      domain,
      label_fa: d?.label_fa ?? domain,
      description_fa: d?.description_fa ?? '',
      roadmap_links: d?.roadmap_links ?? [],
      starter_project_fa: d?.starter_project_fa ?? '',
      band: s.band,
      band_label_fa: s.band_label_fa,
      familiarity: domain in familiarity ? familiarity[domain] : null,
      familiarity_label_fa:
        domain in familiarity ? FAMILIARITY_LABELS_FA[familiarity[domain]] ?? null : null,
      cell_key: cell.key,
      cell_label_fa: cell.label_fa,
    };
  });

  const totalAnswered = skill.reduce((n, s) => n + s.answered, 0);
  const totalServed = skill.reduce((n, s) => n + s.served, 0);

  return {
    report_code: reportCode ?? null,
    created_at: createdAt ?? null,
    bank_version: bank.config.bank_version,
    report_text_version: bank.config.report_text_version ?? 'r1',
    pilot_mode: bank.config.pilot_mode === true,
    intake: {
      degree: intake?.degree ?? null,
      year: intake?.year ?? null,
      goal: intake?.goal ?? null,
    },
    interest: interestResult.domains,
    skill,
    top_domains: selected.top,
    near_ties: selected.nearTies,
    measured_domains: selected.measured,
    cross,
    next_steps: nextSteps,
    total_served: totalServed,
    total_answered: totalAnswered,
    honesty_fa: `این یک تصویر کم‌خطر و خودشناسانه است، نه آزمون تعیین سطح یا مدرک. بر پایهٔ ${faDigits(totalAnswered)} پرسش مهارتی در این جلسه.`,
    caveats_fa: [
      'حوزه‌هایی که در این جلسه اندازه‌گیری نشدند ضعیف نیستند؛ فقط از آن‌ها پرسشی نیامد.',
      'هر باند از پاسخ به حداکثر ۴ پرسش به دست آمده و برآورد همین جلسه است، نه توانایی ثابت تو.',
      'پرسش‌های ردشده از امتیاز و شمارش حذف شده‌اند.',
    ],
  };
}

/**
 * Replay a submission through the deterministic engine.
 * Verifies that the item order is exactly what the engine would have served.
 */
export function replayAnswers(bank, submission) {
  const interestResult = scoreInterest(bank, submission.interestAnswers ?? {});
  const selected = selectDomains(bank, interestResult);
  const state = initSkillState(bank, selected.measured);
  const answers = submission.answers ?? [];
  const expectedTotal = totalSkillItems(bank, selected.measured);

  if (answers.length !== expectedTotal) {
    throw new EngineError(
      'wrong_answer_count',
      `Expected ${expectedTotal} answers, got ${answers.length}.`
    );
  }

  for (const a of answers) {
    const item = pickNext(bank, state, submission.sessionId);
    if (!item || item.id !== a.itemId) {
      throw new EngineError('invalid_item_sequence', 'Item order does not match the engine.');
    }
    applyAnswer(bank, state, item, a.selectedIndex ?? null, a.timeMs, a.hintUsed);
  }
  return { interestResult, selected, state };
}

export function validateInterestAnswers(bank, interestAnswers) {
  if (!interestAnswers || typeof interestAnswers !== 'object' || Array.isArray(interestAnswers)) {
    throw new EngineError('bad_interest_answers', 'interestAnswers must be an object.');
  }
  const [min, max] = bank.config.interest_scale ?? [1, 5];
  for (const item of activeInterestItems(bank)) {
    if (!(item.id in interestAnswers)) {
      throw new EngineError('missing_interest_answer', `Missing interest answer: ${item.id}`);
    }
    const v = interestAnswers[item.id];
    const ok = v === null || (Number.isInteger(v) && v >= min && v <= max);
    if (!ok) throw new EngineError('bad_interest_answer', `Bad value for ${item.id}`);
  }
}
