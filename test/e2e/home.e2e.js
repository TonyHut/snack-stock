// Итерация 38: Главная в настоящем приложении. Открывается первой; блоки считают по истории из базы;
// три быстрых «−1» подряд видны одной строкой — и на Главной, и во всей истории.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, cola, startSite, stopSite, launch, phone, sleep, DAY, URL_EMU } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

const text = (p, sel) => p.evaluate(s => document.querySelector(s)?.innerText || '', sel);

test('Главная: первая вкладка, прогноз/хиты/неделя/без движения, −1 −1 −1 одной строкой', async () => {
  // Без входа: приложение открывается на Home
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const p0 = await ctx.newPage();
  await p0.goto(URL_EMU); await sleep(800);
  assert.equal(await p0.isVisible('#v-home'), true, 'открылась Главная');
  assert.equal(await p0.getAttribute('.tabs button.on', 'data-v'), 'home');
  await ctx.close();

  // Склад: Cola уходит по 2 штуки в день две недели, Kinder 40 дней лежит без движения
  const { W } = await freshWorld();
  const now = Date.now();
  await put(`${W}/items/i1`, cola({ qty: 6 }));
  await put(`${W}/items/i2`, cola({ id: 'i2', name: 'Kinder', cat: 'Snack', qty: 20, created: now - 60 * DAY }));
  for (let d = 1; d <= 14; d++)
    await put(`${W}/events/c${d}`, { id: `c${d}`, t: now - d * DAY, item: 'i1', name: 'Cola', d: -2, after: 6 + 2 * (d - 1), k: 'out', machine: 'm1', at: new Date() });
  await put(`${W}/events/k40`, { id: 'k40', t: now - 40 * DAY, item: 'i2', name: 'Kinder', d: 20, after: 20, k: 'in', at: new Date() });

  const A = await phone(browser, 'A');
  await A.p.click('.tabs button[data-v="home"]'); await sleep(800);
  assert.match(await text(A.p, '[data-block="low"]'), /Stock · 1/, 'заканчивается: Cola');
  assert.match(await text(A.p, '[data-block="forecast"]'), /Cola[\s\S]*~3 days/, '6 штук при ~2 в день — на 3 дня');
  assert.match(await text(A.p, '[data-block="week"]'), /12\s+to machine/, 'за 7 дней ушло 12');
  assert.match(await text(A.p, '[data-block="top"]'), /Cola[\s\S]*12/);
  assert.match(await text(A.p, '[data-block="idle"]'), /Kinder/, 'Kinder 30+ дней без движения');

  // Три быстрых −1 в шторке товара
  await A.p.click('button[data-v="stock"]'); await sleep(400);
  await A.p.click('#v-stock [data-open="i1"] >> nth=0'); await sleep(400);
  for (let i = 0; i < 3; i++) { await A.p.click('#sheet [data-sq="-1"]'); await sleep(250); }
  await A.p.mouse.click(200, 60); await sleep(400);

  await A.p.click('.tabs button[data-v="home"]'); await sleep(500);
  const first = await text(A.p, '[data-block="recent"] .ev');
  assert.match(first, /−3/, 'одна строка на три изменения');
  assert.match(first, /×3/);
  assert.match(first, /now 3/);

  await A.p.click('#home [data-v="hist"]'); await sleep(500);
  assert.equal(await A.p.isVisible('#v-hist'), true, 'вся история открылась с Главной');
  assert.equal(await A.p.getAttribute('.tabs button.on', 'data-v'), 'home', 'подсвечена Home');
  const today = await A.p.evaluate(() => [...document.querySelectorAll('#hist .evs')][0].innerText);
  assert.equal((today.match(/Cola/g) || []).length, 1, 'сегодня у Cola одна строка, а не три');
  await A.p.click('#topBack'); await sleep(300);
  assert.equal(await A.p.isVisible('#v-home'), true, '«назад» ведёт на Главную');
  assert.deepEqual(A.bad, []);
  await A.ctx.close();
});
