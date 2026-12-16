// Фото отдельно от товара (итерация 28): разрезать/склеить и что уходит в облако.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitPhoto, joinPhotos, photoChanged, withInlinePhoto } from '../src/modules/photo/split.js';
import { saveItem, deleteItem, moveItem, saveKitchenDoc, uploadWithPhoto, STOCK_COLLS } from '../src/core/storage.js';
import { fresh } from './helpers.js';

const cola = (x = {}) => ({ id: 'i1', name: 'Cola', qty: 5, photo: 'data:a', cut: true, ...x });

test('splitPhoto / joinPhotos: туда и обратно', () => {
  const { item, pic } = splitPhoto(cola());
  assert.deepEqual(item, { id: 'i1', name: 'Cola', qty: 5 });
  assert.deepEqual(pic, { photo: 'data:a', cut: true });
  assert.equal(splitPhoto(cola({ photo: '' })).pic, null);
  assert.deepEqual(joinPhotos({ i1: item }, { i1: pic }).i1, cola());
  assert.deepEqual(joinPhotos({ i1: item }, {}).i1, item);                    // фото нет
  assert.equal(joinPhotos({ i1: cola({ photo: 'data:old' }) }, { i1: pic }).i1.photo, 'data:old'); // фото в товаре главнее
});

test('photoChanged и withInlinePhoto', () => {
  assert.equal(photoChanged(cola(), cola({ name: 'Pepsi' })), false);
  assert.equal(photoChanged(cola(), cola({ cut: false })), true);
  assert.equal(photoChanged(undefined, cola()), true);
  assert.deepEqual(withInlinePhoto({ a: { id: 'a' }, b: { id: 'b', photo: '' } }).map(x => x.id), ['b']);
});

test('новый товар: товар без фото + фото отдельно', () => {
  const c = fresh();
  saveItem(cola());
  assert.deepEqual(c.find('put', 'items/')[0][2], { id: 'i1', name: 'Cola', qty: 5 });
  assert.deepEqual(c.find('put', 'photos/')[0], ['put', 'photos/i1', { photo: 'data:a', cut: true }]);
});

test('правка названия: фото повторно не отправляется; +/− без фото', () => {
  const c = fresh({ items: { i1: cola() } });
  saveItem(cola({ name: 'Cola Zero' }), { keepQty: true });
  assert.equal(c.find('put', 'photos/').length, 0);
  assert.equal(c.find('patch', 'items/')[0][2].photo, undefined);
  moveItem(cola({ qty: 4 }), -1, false, { id: 'e1', t: 1, item: 'i1', name: 'Cola', d: -1, after: 4, k: 'out' });
  assert.equal(JSON.stringify(c.calls).includes('data:a'), false);
});

test('убрали фото -> документ фото удаляется; удалили товар -> и фото', () => {
  const c = fresh({ items: { i1: cola() } });
  saveItem(cola({ photo: '', cut: false }), { keepQty: true });
  assert.deepEqual(c.find('put', 'photos/')[0], ['put', 'photos/i1', null]);
  saveItem(cola(), { keepQty: true });
  deleteItem('i1');
  assert.deepEqual(c.find('put', 'photos/').at(-1), ['put', 'photos/i1', null]);
  assert.deepEqual(c.find('put', 'items/').at(-1), ['put', 'items/i1', null]);
});

test('кухня: продукт с фото -> kphotos; холодильник как раньше', () => {
  const c = fresh();
  saveKitchenDoc('items', 'k1', { id: 'k1', name: 'Milk', qty: 1, fridge: 'f1', photo: 'data:m' });
  saveKitchenDoc('fridges', 'f1', { id: 'f1', name: 'Main' });
  assert.deepEqual(c.find('put', 'kphotos/')[0], ['put', 'kphotos/k1', { photo: 'data:m', cut: false }]);
  assert.equal(c.find('put', 'kitchen/')[0][2].photo, undefined);
  assert.equal(c.find('put', 'fridges/').length, 1);
});

test('перенос старого товара: оба документа, фото первым', async () => {
  const c = fresh();
  c.put = async (path, data) => { c.calls.push(['put', path, data]); return true; };
  await uploadWithPhoto(STOCK_COLLS, cola());
  assert.deepEqual(c.calls.map(x => x[1]), ['photos/i1', 'items/i1']);
});

test('listenWithPhotos: склеивает товары с фото и переносит старые', async () => {
  const { listenWithPhotos } = await import('../src/core/photo-sync.js');
  const c = fresh(), L = {}, got = [];
  c.put = async (path, data) => { c.calls.push(['put', path, data]); return true; };
  c.listen = (name, o) => { L[name] = o; };
  listenWithPhotos(c, STOCK_COLLS, { onData: x => got.push(x), uploadLocal: () => [], current: () => ({}), canMigrate: () => true });
  L.items.onData({ i1: { id: 'i1', name: 'Cola', qty: 5 } }, { server: true });
  assert.equal(got.length, 0);                                    // фото ещё не пришли — товары не трогаем
  L.photos.onData({ i1: { photo: 'data:a', cut: true } }, { server: true });
  assert.deepEqual(got.at(-1).i1, cola());
  L.items.onData({ i1: { id: 'i1', name: 'Cola', qty: 5 }, i2: { id: 'i2', name: 'Old', qty: 1, photo: 'data:o' } }, { server: true });
  assert.equal(got.at(-1).i2.photo, 'data:o');
  await new Promise(r => setTimeout(r));
  assert.deepEqual(c.calls.map(x => x[1]), ['photos/i2', 'items/i2']); // сначала фото, потом товар без фото
});

test('перенос: фото не приняли (старые правила) — товар с фото не трогаем', async () => {
  const c = fresh();
  c.put = async (path, data) => { c.calls.push(['put', path, data]); return !path.startsWith('photos/'); };
  await uploadWithPhoto(STOCK_COLLS, cola());
  assert.deepEqual(c.calls.map(x => x[1]), ['photos/i1']);
});

test('фото не читаются — остаются фото с телефона', async () => {
  const { listenWithPhotos } = await import('../src/core/photo-sync.js');
  const c = fresh(), L = {}, got = [];
  c.listen = (name, o) => { L[name] = o; };
  listenWithPhotos(c, STOCK_COLLS, { onData: x => got.push(x), uploadLocal: () => [], current: () => ({ i1: cola() }), canMigrate: () => false });
  L.photos.onFail(new Error('permission-denied'));
  L.items.onData({ i1: { id: 'i1', name: 'Cola', qty: 4 } }, { server: true });
  assert.equal(got.at(-1).i1.photo, 'data:a');
  assert.equal(got.at(-1).i1.qty, 4);
});
