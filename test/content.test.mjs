import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bank from '../src/bank.js';
import quizzes from '../content/quizzes.json' with { type: 'json' };
import { buildCatalogFile } from '../scripts/build-quiz-specs.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('content validator passes', () => {
  const out = execFileSync(process.execPath, [resolve(root, 'scripts/check-content.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.match(out, /Content check OK/);
});

test('bank has the expected shape', () => {
  assert.equal(bank.domains.filter((d) => d.active !== false).length, 8);
  assert.equal(bank.interestItems.length, 16);
  assert.equal(bank.items.length, 48);
  const ids = new Set(bank.items.map((i) => i.id));
  assert.equal(ids.size, bank.items.length, 'item ids must be unique');
  for (const it of bank.items) {
    assert.ok(it.choices_fa.length === 4);
    assert.ok(it.answer_index >= 0 && it.answer_index <= 3);
    assert.ok(it.feedback_fa.length === 4);
  }
});

test('ten topic quizzes are present and valid', () => {
  assert.equal(quizzes.quizzes.length, 10);
  const ids = new Set(quizzes.quizzes.map((q) => q.id));
  assert.equal(ids.size, 10);
  for (const d of bank.domains.filter((x) => x.active !== false)) {
    assert.ok(ids.has(d.id), `missing quiz for domain ${d.id}`);
  }
  assert.ok(ids.has('starter'));
  assert.ok(ids.has('challenge'));
  const itemsById = new Map(bank.items.map((i) => [i.id, i]));
  for (const q of quizzes.quizzes) {
    assert.ok(q.title_fa && q.description_fa, `${q.id}: missing title/description`);
    assert.ok(q.item_ids.length >= 6, `${q.id}: only ${q.item_ids.length} items`);
    assert.equal(new Set(q.item_ids).size, q.item_ids.length, `${q.id}: duplicate item ids`);
    for (const itemId of q.item_ids) {
      const it = itemsById.get(itemId);
      assert.ok(it, `${q.id}: unknown item ${itemId}`);
      assert.ok(it.choices_fa.length === 4 && it.answer_index >= 0 && it.answer_index <= 3);
    }
  }
});

test('content/quizzes.json matches the generator (no drift)', () => {
  const generated = buildCatalogFile(quizzes.google_forms || {});
  assert.deepEqual(quizzes.quizzes, generated.quizzes);
  assert.deepEqual(quizzes.domains, generated.domains);
});
