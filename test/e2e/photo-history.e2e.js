// Фото отдельно от товара (итерация 28) и история «только новое» (итерация 31).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, get, list, cola, startSite, stopSite, launch, phone, minusOne, localEventIds, sleep, DAY } from './helpers.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

test('старое фото внутри товара переносится в photos/<id>; фото видно на обоих телефонах', async () => {
  const { W } = await freshWorld();
  await put(`${W}/items/i1`, cola({ photo: PNG, cut: true }));
  const A = await phone(browser, 'A'), B = await phone(browser, 'B');
  await sleep(1500);
  const item = await get(`${W}/items/i1`);
  assert.equal('photo' in item, false, 'в товаре фото больше нет');
  assert.equal((await get(`${W}/photos/i1`)).photo, PNG);
  await minusOne(A.p); await sleep(2000);
  for (const x of [A, B]) assert.ok(await x.p.$('[data-open="i1"] img'), `${x.name}: фото на месте`);
  assert.deepEqual([...A.bad, ...B.bad], []);
});

test('новый телефон скачивает всю историю; событие «телефона без сети» доходит при следующем открытии', async () => {
  const { W } = await freshWorld();
  await put(`${W}/items/i1`, cola());
  await put(`${W}/events/old200`, { id: 'old200', t: Date.now() - 200 * DAY, item: 'i1', name: 'Cola', d: 5, after: 10, k: 'in' });
  const B = await phone(browser, 'B');
  assert.deepEqual(await localEventIds(B.p), ['old200']);       // старше 92 дней — раньше бы не пришло
  await B.p.close();
  // событие со старым временем t (3 дня), но в облако попало сейчас (at)
  await put(`${W}/events/late3d`, { id: 'late3d', t: Date.now() - 3 * DAY, item: 'i1', name: 'Cola', d: -2, after: 8, k: 'out', at: new Date() });
  const p = await B.ctx.newPage(); await p.goto('http://localhost:8091/?emu'); await sleep(3500);
  assert.deepEqual(await localEventIds(p), ['late3d', 'old200']);
  assert.equal((await list(`${W}/events`)).length, 2);
  assert.deepEqual(B.bad, []);
});
