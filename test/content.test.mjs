import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bank from '../src/bank.js';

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
