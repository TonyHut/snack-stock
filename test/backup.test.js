// Резервная копия: туда и обратно (src/modules/backup/backup.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/core/state.js';
import { fresh } from './helpers.js';
import { backupText, restoreBackup, backupFilename } from '../src/modules/backup/backup.js';

const e = { id: 'e1', t: 1, item: 'a', name: 'Mars', d: 5, after: 5, k: 'in' };

test('копия -> восстановление: те же товары и история, в облако — события по одному', () => {
  fresh({ items: { a: { id: 'a', name: 'Mars', qty: 5 } }, logs: { '1970-01': [e] } });
  const txt = backupText();
  const cloud = fresh({ items: { z: { id: 'z', name: 'Old', qty: 1 } } });
  assert.equal(restoreBackup(txt), 1);
  assert.deepEqual(Object.keys(state.items), ['a']);
  assert.ok(cloud.find('put', 'items/z').some(c => c[2] === null)); // лишний товар удалён
  assert.deepEqual(cloud.find('put', 'events/').map(c => c[1]), ['events/e1']);
});

test('старая копия без кухни — кухню не трогаем', () => {
  fresh({ kitchen: { fridges: {}, items: { k1: { id: 'k1', name: 'Milk', qty: 1 } }, logs: {} } });
  restoreBackup(JSON.stringify({ app: 'snack-stock', v: 1, items: {}, logs: {} }));
  assert.ok(state.kitchen.items.k1);
});

test('не копия — ошибка; имя файла с датой', () => {
  fresh();
  assert.throws(() => restoreBackup('{"hello":1}'));
  assert.equal(backupFilename(new Date(2026, 0, 5)), 'snack-stock-2026-01-05.json');
});
