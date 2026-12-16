// Загрузка автомата: список «что беру» и списание разом (src/modules/restock/restock.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/core/state.js';
import { fresh } from './helpers.js';
import { setRunQty, addToRun, runTotal, runQty, commitRun, clearRun } from '../src/modules/restock/restock.js';

const stock = () => ({ items: { a: { id: 'a', name: 'Mars', qty: 5 }, b: { id: 'b', name: 'Cola', qty: 2 } } });

test('нельзя взять больше, чем есть на складе', () => {
  fresh(stock()); clearRun();
  setRunQty('b', 10);
  assert.equal(runQty('b'), 2);
  addToRun('a'); addToRun('a');
  assert.equal(runTotal(), 4);
});

test('списать всё: каждое списание в автомат, Undo возвращает всё', () => {
  const cloud = fresh(stock()); clearRun();
  setRunQty('a', 3); setRunQty('b', 2);
  const r = commitRun();
  assert.deepEqual([r.items, r.pcs], [2, 5]);
  assert.equal(state.items.a.qty, 2);
  assert.equal(state.items.b.qty, 0);
  const evs = cloud.find('put', 'events/').map(c => c[2]);
  assert.ok(evs.every(e => e.k === 'out' && e.machine === r.machine));
  assert.equal(runTotal(), 0); // список очищен
  r.undo();
  assert.equal(state.items.a.qty, 5);
  assert.equal(state.items.b.qty, 2);
});

test('пустой список — нечего списывать', () => {
  fresh(stock()); clearRun();
  assert.equal(commitRun(), null);
});
