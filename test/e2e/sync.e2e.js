// Двое работают одновременно, оба без сети (итерации 24, 32): правки складываются, история одинаковая у обоих.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, get, list, cola, startSite, stopSite, launch, phone, minusOne, qtyOf, localEventIds, sleep } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

test('два телефона офлайн списали по 1 из 10 → 8 у обоих и в облаке', async () => {
  const { W } = await freshWorld();
  await put(`${W}/items/i1`, cola());
  const A = await phone(browser, 'A'), B = await phone(browser, 'B');
  assert.equal((await qtyOf(A.p)).trim(), '10');
  for (const x of [A, B]) await x.ctx.setOffline(true);
  for (const x of [A, B]) await minusOne(x.p);
  assert.equal((await qtyOf(A.p)).trim(), '9');
  for (const x of [A, B]) await x.ctx.setOffline(false);
  await sleep(6000);
  assert.equal((await get(`${W}/items/i1`)).qty, 8);
  assert.equal((await qtyOf(A.p)).trim(), '8');
  assert.equal((await qtyOf(B.p)).trim(), '8');
  const events = await list(`${W}/events`);
  assert.equal(events.length, 2);
  assert.ok(events.every(e => e.at instanceof Date), 'у события есть время сервера');
  assert.deepEqual(await localEventIds(A.p), await localEventIds(B.p));
  assert.deepEqual([...A.bad, ...B.bad], []);
});

test('переименование не трогает количество; Undo убирает событие у всех', async () => {
  const { W } = await freshWorld();
  await put(`${W}/items/i1`, cola());
  const A = await phone(browser, 'A'), B = await phone(browser, 'B');
  await A.p.click('#v-stock [data-open="i1"] >> nth=0'); await sleep(300); await A.p.click('#mEdit'); await sleep(300);
  await A.p.fill('#iName', 'Cola Zero'); await A.p.click('#iOk'); await sleep(800);
  await minusOne(B.p);                                    // B списал, пока A переименовывал
  await sleep(1500);
  const it = await get(`${W}/items/i1`);
  assert.equal(it.name, 'Cola Zero');
  assert.equal(it.qty, 9);
  // A: −1 и сразу Undo
  await A.p.click('#v-stock [data-open="i1"] >> nth=0'); await sleep(300); await A.p.click('#sheet [data-sq="-1"]'); await sleep(300);
  await A.p.click('#tundo'); await sleep(300); await A.p.mouse.click(200, 60);
  await sleep(2000);
  assert.equal((await get(`${W}/items/i1`)).qty, 9);
  assert.equal((await list(`${W}/events`)).length, 1);
  assert.deepEqual(await localEventIds(A.p), await localEventIds(B.p));
  assert.deepEqual([...A.bad, ...B.bad], []);
});
