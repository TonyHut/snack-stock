// Тесты чистых функций синхронизации истории (src/modules/history/sync.js). Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeEvents, missingEntries, addEntries, historySince } from '../src/modules/history/sync.js';

const t = s => new Date(s).getTime();
const ev = (id, when, d = -1) => ({ id, t: t(when), item: 'i1', name: 'Cola', d, after: 0, k: d > 0 ? 'in' : 'out' });

test('mergeEvents: свежее — из облака, старое — с телефона', () => {
  const since = t('2026-12-01');
  const logs = { '2026-11': [ev('old', '2026-11-20')], '2026-12': [ev('undone', '2026-12-05'), ev('mine', '2026-12-06')] };
  const cloud = { mine: ev('mine', '2026-12-06'), other: ev('other', '2026-12-07') };
  const out = mergeEvents(logs, cloud, since);
  assert.deepEqual(out['2026-11'].map(e => e.id), ['old']);
  assert.deepEqual(out['2026-12'].map(e => e.id), ['mine', 'other']); // «undone» отменили на другом телефоне — пропало
});

test('mergeEvents: не меняет исходный объект', () => {
  const logs = { '2026-12': [ev('a', '2026-12-05')] };
  mergeEvents(logs, {}, t('2026-12-01'));
  assert.equal(logs['2026-12'].length, 1);
});

test('missingEntries + addEntries: перенос старой облачной истории', () => {
  const logs = { '2026-12': [ev('a', '2026-12-05')] };
  const legacy = { '2026-12': [ev('a', '2026-12-05'), ev('b', '2026-12-04')], '2026-10': [ev('c', '2026-10-01')] };
  const add = missingEntries(logs, legacy);
  assert.deepEqual(add.map(e => e.id).sort(), ['b', 'c']);
  const out = addEntries(logs, add);
  assert.deepEqual(out['2026-12'].map(e => e.id), ['b', 'a']); // по времени
  assert.deepEqual(out['2026-10'].map(e => e.id), ['c']);
  assert.equal(logs['2026-12'].length, 1);
});

test('historySince: N дней назад', () => {
  assert.equal(historySince(2, t('2026-12-10')), t('2026-12-08'));
});
