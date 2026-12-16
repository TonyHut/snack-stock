// Тесты склада: что уходит в облако при изменении количества (src/modules/inventory/inventory.js). Запуск: npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/core/state.js';
import { initStorage, attachCloud } from '../src/core/storage.js';
import { createMemoryStorage } from '../src/providers/storage/memory.js';
import { changeQty } from '../src/modules/inventory/inventory.js';

// Ненастоящее облако: просто записывает, что его попросили сделать
let calls;
const fakeCloud = {
  put: (path, data) => calls.push(['put', path, data]),
  patch: (path, fields, inc) => calls.push(['patch', path, fields, inc]),
  // Пакет (итерация 32): раскладываем на записи, как если бы ушли по одной
  batch: ops => { calls.push(['batch', ops.length]); for (const o of ops) o.del ? fakeCloud.put(o.path, null) : o.patch ? fakeCloud.patch(o.path, o.patch, o.inc) : fakeCloud.put(o.path, o.set); },
};

beforeEach(() => {
  calls = [];
  initStorage(createMemoryStorage({ items: { i1: { id: 'i1', name: 'Cola', qty: 10 } }, logs: {} }));
  attachCloud(fakeCloud);
});

test('списание: в облако «прибавь −1», а не «стало 9»', () => {
  const r = changeQty('i1', -1);
  assert.equal(state.items.i1.qty, 9);
  const p = calls.find(c => c[0] === 'patch');
  assert.deepEqual(p[3], { qty: -1 });
  assert.equal('qty' in p[2], false);
  assert.ok(calls.some(c => c[0] === 'put' && c[1] === 'events/' + Object.values(state.logs).flat()[0].id));
  assert.ok(r);
  assert.deepEqual(calls[0], ['batch', 2]); // остаток и событие — одним пакетом
});

test('пересчёт полки: точное число', () => {
  changeQty('i1', -3, 'count');
  const p = calls.find(c => c[0] === 'patch');
  assert.equal(p[2].qty, 7);
  assert.equal(p[3], null);
});

test('Undo: «прибавь +1» и событие удаляется', () => {
  const r = changeQty('i1', -1);
  calls = [];
  r.undo();
  assert.equal(state.items.i1.qty, 10);
  assert.deepEqual(calls.find(c => c[0] === 'patch')[3], { qty: 1 });
  assert.ok(calls.some(c => c[0] === 'put' && c[1].startsWith('events/') && c[2] === null));
  assert.equal(Object.values(state.logs).flat().length, 0);
});

test('нельзя уйти ниже нуля', () => {
  changeQty('i1', -25);
  assert.equal(state.items.i1.qty, 0);
  assert.deepEqual(calls.find(c => c[0] === 'patch')[3], { qty: -10 });
});

import { addMany, sortedItems, findByBarcode } from '../src/modules/inventory/inventory.js';

test('addMany: «название, количество» построчно, повторы пропускаем', () => {
  const n = addMany('Snickers, 24\nCola;6\n\ncola, 3\nWater');
  assert.equal(n, 2); // Cola уже есть (i1), «cola» — тоже она
  const names = Object.values(state.items).map(i => i.name).sort();
  assert.deepEqual(names, ['Cola', 'Snickers', 'Water']);
  assert.equal(Object.values(state.items).find(i => i.name === 'Snickers').qty, 24);
});

test('sortedItems: заканчивающиеся сверху; findByBarcode', () => {
  state.items.i2 = { id: 'i2', name: 'Aqua', qty: 50, barcode: '123' };
  state.items.i1.qty = 2;
  assert.deepEqual(sortedItems().map(i => i.id), ['i1', 'i2']);
  assert.equal(findByBarcode('123').id, 'i2');
  assert.equal(findByBarcode('123', 'i2'), undefined);
});
