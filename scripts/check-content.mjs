#!/usr/bin/env node
// Structural validator for content/*.json. Exits 1 on any error.
// Structural checks do not prove pedagogical quality or key correctness.
import bank from '../src/bank.js';

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

const { config, domains, interestItems, items } = bank;
const pilot = config.pilot_mode === true;
const domainIds = new Set();
const activeDomainIds = [];

for (const d of domains) {
  if (!d.id) err('domain without id');
  if (domainIds.has(d.id)) err(`duplicate domain id: ${d.id}`);
  domainIds.add(d.id);
  if (d.active !== false) activeDomainIds.push(d.id);
  for (const k of ['label_fa', 'label_en', 'description_fa', 'starter_project_fa']) {
    if (typeof d[k] !== 'string' || !d[k].trim()) err(`domain ${d.id}: missing ${k}`);
  }
  if (!Array.isArray(d.roadmap_links)) err(`domain ${d.id}: roadmap_links must be an array`);
}

if (!domainIds.has(config.core_domain ?? 'core')) err('core_domain missing from domains');

// Interest items
const interestIds = new Set();
const interestPerDomain = new Map(activeDomainIds.map((d) => [d, 0]));
for (const it of interestItems) {
  if (!it.id) err('interest item without id');
  if (interestIds.has(it.id)) err(`duplicate interest id: ${it.id}`);
  interestIds.add(it.id);
  if (!domainIds.has(it.domain_id)) err(`interest ${it.id}: unknown domain ${it.domain_id}`);
  else if (it.active !== false) interestPerDomain.set(it.domain_id, (interestPerDomain.get(it.domain_id) ?? 0) + 1);
  if (typeof it.prompt_fa !== 'string' || !it.prompt_fa.trim()) err(`interest ${it.id}: empty prompt_fa`);
}
const iWant = config.interest_items_per_domain ?? 2;
for (const [d, n] of interestPerDomain) {
  if (n !== iWant) err(`interest: domain ${d} has ${n} active items, expected ${iWant}`);
}

// Items
const ids = new Set();
const kinds = new Set(['mcq', 'code_trace', 'output_predict']);
const statuses = new Set(['draft', 'reviewed', 'published', 'retired']);
const servableByDomain = new Map(activeDomainIds.map((d) => [d, []]))

for (const it of items) {
  const at = `item ${it.id ?? '(no id)'}`;
  if (!it.id) err('item without id');
  if (ids.has(it.id)) err(`duplicate item id: ${it.id}`);
  ids.add(it.id);
  if (!/^[a-z0-9_]+\.[a-z0-9-]+$/.test(it.id ?? '')) warn(`${at}: id does not match domain.topic-slug`);
  if (!domainIds.has(it.domain_id)) err(`${at}: unknown domain_id ${it.domain_id}`);
  if (!Number.isInteger(it.difficulty) || it.difficulty < 1 || it.difficulty > 5) err(`${at}: difficulty must be integer 1..5`);
  if (!kinds.has(it.kind)) err(`${at}: bad kind ${it.kind}`);
  if (typeof it.prompt_fa !== 'string' || !it.prompt_fa.trim()) err(`${at}: empty prompt_fa`);
  if (typeof it.hint_fa !== 'string' || !it.hint_fa.trim()) err(`${at}: empty hint_fa`);
  if (typeof it.explanation_fa !== 'string' || !it.explanation_fa.trim()) err(`${at}: empty explanation_fa`);
  if (it.kind !== 'mcq' && (typeof it.code !== 'string' || !it.code.trim())) err(`${at}: kind ${it.kind} needs code`);
  if (!statuses.has(it.status)) err(`${at}: bad status ${it.status}`);
  if (!Array.isArray(it.choices_fa) || it.choices_fa.length !== 4) {
    err(`${at}: choices_fa must have 4 entries`);
  } else {
    const cleaned = it.choices_fa.map((c) => (typeof c === 'string' ? c.trim() : ''));
    if (cleaned.some((c) => !c)) err(`${at}: empty choice`);
    if (new Set(cleaned).size !== 4) err(`${at}: choices must be distinct after strip`);
    if (cleaned.some((c) => /^(همه|هیچ‌کدام)/.test(c))) warn(`${at}: all/none option`);
  }
  if (!Number.isInteger(it.answer_index) || it.answer_index < 0 || it.answer_index > 3) err(`${at}: answer_index must be 0..3`);
  if (!Array.isArray(it.feedback_fa) || it.feedback_fa.length !== 4 || it.feedback_fa.some((f) => typeof f !== 'string' || !f.trim())) {
    err(`${at}: feedback_fa must have 4 non-empty strings`);
  }
  if (typeof it.source !== 'string' || !it.source.trim()) err(`${at}: empty source`);
  if (it.status === 'published' || it.status === 'reviewed') {
    if (!it.reviewer || !String(it.reviewer).trim()) err(`${at}: status ${it.status} needs reviewer`);
    if (!it.reviewed_at || !String(it.reviewed_at).trim()) err(`${at}: status ${it.status} needs reviewed_at`);
  }
  const servable = it.status === 'published' || (pilot && it.status === 'draft');
  if (servable && activeDomainIds.includes(it.domain_id)) servableByDomain.get(it.domain_id).push(it);

  // Cueing warnings
  if (Array.isArray(it.choices_fa) && it.choices_fa.length === 4 && Number.isInteger(it.answer_index)) {
    const lens = it.choices_fa.map((c) => String(c ?? '').trim().length);
    const others = lens.filter((_, i) => i !== it.answer_index);
    const avg = others.reduce((s, x) => s + x, 0) / 3;
    if (avg > 0 && lens[it.answer_index] > avg * 1.25) warn(`${at}: correct option is > 1.25x longer than others`);
  }
}

for (const d of activeDomainIds) {
  const list = servableByDomain.get(d);
  if (list.length < 6) err(`domain ${d}: ${list.length} servable items, need at least 6`);
  const levels = new Set(list.map((i) => i.difficulty));
  for (let l = 1; l <= 5; l++) if (!levels.has(l)) err(`domain ${d}: no servable item at difficulty ${l}`);
}

if (!pilot) {
  for (const d of activeDomainIds) {
    for (const it of servableByDomain.get(d)) {
      if (it.status === 'published' && (!it.reviewer || !it.reviewed_at)) err(`item ${it.id}: published without reviewer`);
    }
  }
}

for (const w of warnings) console.warn(`warn: ${w}`);
if (errors.length) {
  console.error(`Content check FAILED (${errors.length} errors):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(
  `Content check OK — ${domains.length} domains, ${interestItems.length} interest items, ${items.length} skill items ` +
    `(${pilot ? 'pilot mode: draft items servable' : 'published only'}).`
);
