// Кухня: холодильники, количество, история с by (src/modules/kitchen/kitchen.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/core/state.js';
import { fresh } from './helpers.js';
import { fridges, addFridge, canDeleteFridge, deleteFridge, saveKitchenItem, changeKitchenQty, fridgeOf } from '../src/modules/kitchen/kitchen.js';

test('нет холодильников — показываем «Fridge 1»; первый продукт его создаёт', () => {
  const cloud = fresh();
  assert.deepEqual(fridges().map(f => f.id), ['f1']);
  saveKitchenItem({ id: 'k1', name: 'Milk', qty: 2 });
  assert.ok(state.kitchen.fridges.f1);
  assert.equal(state.kitchen.items.k1.fridge, 'f1');
  assert.ok(cloud.find('put', 'fridges/f1').length);
});

test('удалить можно только пустой и не последний холодильник', () => {
  fresh();
  saveKitchenItem({ id: 'k1', name: 'Milk', qty: 2 });
  const f2 = addFridge('Freezer');
  assert.equal(canDeleteFridge('f1'), false); // в нём молоко
  assert.equal(canDeleteFridge(f2.id), true);
  assert.equal(deleteFridge(f2.id), true);
  assert.equal(canDeleteFridge('f1'), false); // последний
});

test('продукт из удалённого холодильника показывается в первом', () => {
  fresh({ kitchen: { fridges: { f1: { id: 'f1', name: 'Fridge 1', created: 1 } }, items: {}, logs: {} } });
  assert.equal(fridgeOf({ fridge: 'gone' }), 'f1');
});

test('−1: в облако «прибавь −1», в истории by — кто изменил', () => {
  const cloud = fresh({ user: { uid: 'u1', email: 'anna@x.dev' },
    kitchen: { fridges: {}, items: { k1: { id: 'k1', name: 'Milk', fridge: 'f1', qty: 3 } }, logs: {} } });
  const r = changeKitchenQty('k1', -1);
  assert.equal(state.kitchen.items.k1.qty, 2);
  assert.deepEqual(cloud.find('patch', 'kitchen/k1')[0][3], { qty: -1 });
  const ev = cloud.find('put', 'kevents/')[0][2];
  assert.deepEqual(ev.by, { uid: 'u1', name: 'anna' });
  assert.equal(ev.fridge, 'f1');
  r.undo();
  assert.equal(state.kitchen.items.k1.qty, 3);
  assert.equal(Object.values(state.kitchen.logs).flat().length, 0);
});

test('правка продукта не трогает количество в облаке', () => {
  const cloud = fresh({ kitchen: { fridges: {}, items: { k1: { id: 'k1', name: 'Milk', fridge: 'f1', qty: 3 } }, logs: {} } });
  saveKitchenItem({ id: 'k1', name: 'Milk 2%', fridge: 'f1', qty: 99 }); // 99 — устаревшее число из шторки
  const p = cloud.find('patch', 'kitchen/k1')[0];
  assert.equal('qty' in p[2], false);
  assert.equal(state.kitchen.items.k1.qty, 3);
});
