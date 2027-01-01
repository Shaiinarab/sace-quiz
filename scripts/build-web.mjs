#!/usr/bin/env node
// Build the static site into dist/:
//   hub (index.html, hub.js), diagnostic (diagnostic.html, app.js), topic quizzes
//   (quiz.html, quiz.js), styles.css, engine.js, config.js, content/bank.json,
//   content/quizzes.json
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

const { default: bank } = await import('../src/bank.js');

rmSync(dist, { recursive: true, force: true });
mkdirSync(resolve(dist, 'content'), { recursive: true });

const webFiles = ['index.html', 'hub.js', 'diagnostic.html', 'app.js', 'quiz.html', 'quiz.js', 'styles.css'];
for (const f of webFiles) {
  const src = resolve(root, 'web', f);
  if (!existsSync(src)) {
    console.error(`Missing web/${f}`);
    process.exit(1);
  }
  cpSync(src, resolve(dist, f));
}
cpSync(resolve(root, 'src', 'engine.js'), resolve(dist, 'engine.js'));

writeFileSync(resolve(dist, 'content', 'bank.json'), JSON.stringify(bank));

const quizzesPath = resolve(root, 'content', 'quizzes.json');
if (!existsSync(quizzesPath)) {
  console.error('Missing content/quizzes.json — run `npm run quizzes` first.');
  process.exit(1);
}
cpSync(quizzesPath, resolve(dist, 'content', 'quizzes.json'));

const apiBase = (process.env.QUIZ_API_BASE || '').replace(/\/+$/, '');
writeFileSync(
  resolve(dist, 'config.js'),
  `window.QUIZ_CONFIG = ${JSON.stringify({ apiBase }, null, 2)};\n`
);

// Minimal guard: never publish the app with zero servable items.
const pilot = bank.config.pilot_mode === true;
const servable = bank.items.filter((i) => i.status === 'published' || (pilot && i.status === 'draft'));
if (servable.length === 0) {
  console.error('Build failed: no servable items');
  process.exit(1);
}
const quizzes = JSON.parse(readFileSync(quizzesPath, 'utf8'));
if (!Array.isArray(quizzes.quizzes) || quizzes.quizzes.length !== 10) {
  console.error(`Build failed: expected 10 quizzes in content/quizzes.json, got ${quizzes.quizzes?.length}`);
  process.exit(1);
}

const files = [
  ...webFiles,
  'engine.js',
  'config.js',
  'content/bank.json',
  'content/quizzes.json',
];
let bytes = 0;
for (const f of files) bytes += readFileSync(resolve(dist, f)).length;
console.log(
  `Built dist/ — ${files.length} files, ${(bytes / 1024).toFixed(1)} KB, ` +
    `${servable.length} servable items, ${quizzes.quizzes.length} quizzes, apiBase=${apiBase || '(none)'}`
);
