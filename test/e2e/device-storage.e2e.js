// Итерация 41: данные на телефоне в IndexedDB. Телефон со старыми данными в localStorage — они переезжают;
// изменения переживают перезагрузку, даже когда localStorage забит до отказа; без IndexedDB — старое хранилище
// и красная ошибка, если места нет (раньше она терялась молча).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSite, stopSite, launch, minusOne, qtyOf, deviceGet, sleep, URL_EMU } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
const OLD = {
  items: { i1: { id: 'i1', name: 'Cola', cat: 'Drink', qty: 7, icon: '🥤', photo: PIC, cut: true, created: 1 } },
  logs: { '2026-12': [{ id: 'e1', t: Date.now() - 3600e3, item: 'i1', name: 'Cola', d: 7, after: 7, k: 'in' }] },
};

// Новый «телефон» без входа; old — что лежало в localStorage до обновления; noIdb — браузер без IndexedDB
async function oldPhone({ noIdb = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(([data, noIdb]) => {
    if (noIdb) Object.defineProperty(window, 'indexedDB', { value: undefined });
    if (!localStorage.getItem('snackstock.v1')) localStorage.setItem('snackstock.v1', data);
  }, [JSON.stringify(OLD), noIdb]);
  const p = await ctx.newPage();
  const bad = [];
  p.on('pageerror', e => bad.push(e.message));
  await p.goto(URL_EMU); await sleep(800);
  await p.click('button[data-v="stock"]'); await sleep(300);
  return { ctx, p, bad };
}
// Забить localStorage до отказа, до последнего символа (как у телефона, где 5 МБ кончились)
const fillBox = p => p.evaluate(() => {
  let i = 0, err = 'not full';
  for (const size of [100000, 10000, 1000, 100, 10, 1])
    for (;;) { try { localStorage.setItem('junk' + i++, 'x'.repeat(size)); } catch (e) { err = e.name; break; } }
  return err;
});
const reload = async p => { await p.reload(); await sleep(800); await p.click('button[data-v="stock"]'); await sleep(300); };

test('старый телефон: данные переезжают в IndexedDB, старый ключ не тронут, −1 переживает перезагрузку', async () => {
  const { ctx, p, bad } = await oldPhone();
  assert.equal((await qtyOf(p)).trim(), '7', 'товар со старого хранилища на месте');
  assert.equal((await deviceGet(p, 'v1/meta')).from, 'localStorage');
  assert.equal((await deviceGet(p, 'v1/items')).i1.photo, undefined, 'товар в базе без фото');
  assert.equal((await deviceGet(p, 'v1/pic/i1')).photo, PIC, 'фото — отдельной записью');
  assert.ok(await p.isVisible('#v-stock [data-open="i1"] img'), 'фото видно');

  await minusOne(p); await sleep(300);
  assert.equal((await qtyOf(p)).trim(), '6');
  await reload(p);
  assert.equal((await qtyOf(p)).trim(), '6', 'после перезагрузки — из IndexedDB');
  const old = await p.evaluate(() => JSON.parse(localStorage.getItem('snackstock.v1')));
  assert.equal(old.items.i1.qty, 7, 'старый ключ остался как был — запасная копия');
  assert.deepEqual(bad, []);
  await ctx.close();
});

test('localStorage забит до отказа: изменения всё равно сохраняются, ошибки нет, More показывает заполненность', async () => {
  const { ctx, p, bad } = await oldPhone();
  assert.equal(await fillBox(p), 'QuotaExceededError', 'в localStorage больше ничего не влезает');
  await minusOne(p); await minusOne(p); await sleep(300);
  assert.equal(await p.evaluate(() => document.querySelector('#etoast')?.classList.contains('on')), false, 'красной ошибки нет');
  await reload(p);
  assert.equal((await qtyOf(p)).trim(), '5', 'оба −1 сохранились');
  const ids = Object.values(await deviceGet(p, 'v1/logs')).flat().length;
  assert.equal(ids, 3, 'история: привоз + два −1');

  await p.click('button[data-v="more"]'); await sleep(500);
  const card = await p.textContent('#dev');
  assert.match(card, /phone's database \(IndexedDB\)/);
  assert.match(card, /Browser box/);
  assert.equal(await p.isVisible('#dev .meter.hi'), true, 'полоска красная: коробка почти полная');
  assert.deepEqual(bad, []);
  await ctx.close();
});

test('браузер без IndexedDB: работает на localStorage, а переполнение — красная ошибка, а не тишина', async () => {
  const { ctx, p, bad } = await oldPhone({ noIdb: true });
  assert.equal((await qtyOf(p)).trim(), '7', 'данные из localStorage');
  await minusOne(p); await sleep(200);
  await reload(p);
  assert.equal((await qtyOf(p)).trim(), '6', 'localStorage, пока есть место, работает как раньше');
  assert.equal(await fillBox(p), 'QuotaExceededError');
  await minusOne(p); await sleep(400);
  assert.equal(await p.evaluate(() => document.querySelector('#etoast')?.classList.contains('on')), true, 'красный попап');
  assert.match(await p.textContent('#emsg'), /Could not save on this phone/);
  await p.click('button[data-v="more"]'); await sleep(500);
  assert.match(await p.textContent('#dev'), /small browser box/);
  assert.deepEqual(bad, []);
  await ctx.close();
});
