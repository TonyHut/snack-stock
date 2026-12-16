// Мелкие модули: угадывание иконки, история по дням, место ошибки в коде
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guess } from '../src/modules/inventory/guess.js';
import { recentEventsByDay } from '../src/modules/history/history.js';
import { firstFrame, lookup } from '../src/modules/errors/where.js';

test('guess: напитки по названию, остальное — Snack', () => {
  assert.equal(guess('Coca-Cola 0.5').cat, 'Drink');
  assert.equal(guess('Вода').cat, 'Drink');
  assert.deepEqual(guess('Something odd'), { icon: '📦', cat: 'Snack' });
});

test('recentEventsByDay: новые сверху, по дням, с лимитом', () => {
  const at = (d, h) => new Date(2026, 11, d, h).getTime();
  const logs = { '2026-12': [{ id: 1, t: at(1, 9) }, { id: 2, t: at(2, 9) }, { id: 3, t: at(2, 18) }] };
  const days = recentEventsByDay(2, logs);
  const keys = Object.keys(days);
  assert.equal(keys.length, 1);
  assert.deepEqual(days[keys[0]].map(e => e.id), [3, 2]);
});

test('firstFrame + lookup: стек -> файл:строка', () => {
  const page = 'https://tonyhut.github.io/snack-stock/?v=abc';
  const stack = 'TypeError: x\n    at foo (https://cdn.other/lib.js:1:5)\n    at bar (https://tonyhut.github.io/snack-stock/index.html:12:30)';
  const frame = firstFrame(stack, page);
  assert.deepEqual(frame, { line: 12, col: 30 });
  const table = { line: 10, files: ['src/ui/a.js'], map: { 2: [0, 0, 5, 25, 0, 7] } }; // строка 12 = 10 + 2; с колонки 25 — a.js:7
  assert.equal(lookup(table, frame), 'src/ui/a.js:7');
  assert.equal(lookup(table, { line: 99, col: 1 }), '');
});
