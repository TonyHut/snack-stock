// Команда (итерация 27): приглашение по email → подтверждение → вступление → работа вдвоём → viewer → убрать.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, get, cola, startSite, stopSite, launch, phone, minusOne, qtyOf, signUp, verifyEmail, sleep } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

test('владелец приглашает bob, тот вступает, меняет склад, становится viewer, его убирают', async () => {
  const { W } = await freshWorld();
  const bob = await signUp('bob@test.dev');
  await put(`${W}/items/i1`, cola());
  const A = await phone(browser, 'A');
  await A.p.click('button[data-v="more"]'); await sleep(300);
  await A.p.fill('#tEmail', 'Bob@Test.dev'); await A.p.click('#tInvite'); await sleep(1500);   // регистр email не важен
  const B = await phone(browser, 'B', 'bob@test.dev');
  await verifyEmail(bob.localId);
  await B.p.click('button[data-v="more"]'); await sleep(300);
  await B.p.click('#tVerified'); await sleep(2000);
  await B.p.click('[data-join]'); await sleep(4000);
  await B.p.click('button[data-v="stock"]'); await sleep(800);
  assert.equal((await qtyOf(B.p)).trim(), '10', 'bob видит склад alice');
  await minusOne(B.p); await sleep(2500);
  assert.equal((await get(`${W}/items/i1`)).qty, 9);
  await A.p.click('.tabs button[data-v="home"]'); await sleep(300);
  await A.p.click('#home [data-v="hist"]'); await sleep(500);   // история — с Главной (итерация 38)
  assert.match(await A.p.evaluate(() => document.getElementById('hist').innerText), /bob/i, 'в истории видно, кто изменил');
  // bob → viewer: кнопки правки прячутся
  await A.p.click('button[data-v="more"]'); await sleep(300);
  await A.p.click('#team [data-role="viewer"]'); await sleep(2500);
  assert.equal(await B.p.evaluate(() => document.documentElement.dataset.role), 'viewer');
  // убрать bob: он возвращается в свой склад
  await A.p.click('#team [data-remove]'); await A.p.click('#team [data-remove]'); await sleep(3000);
  await B.p.click('button[data-v="stock"]'); await sleep(500);
  assert.equal(await B.p.locator('#v-stock [data-open="i1"]').count(), 0, 'товаров alice в списке больше нет');
  assert.deepEqual([...A.bad, ...B.bad], []);
});
