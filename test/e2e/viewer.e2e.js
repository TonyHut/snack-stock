// Итерация 36: «View only» (viewer) в настоящем приложении ничего не может изменить.
// Проверяем и обычный путь (кнопок нет, тап по товару не открывает правку), и обходной:
// скрытую кнопку «ввести штрихкод» нажимаем программно, как сделал бы тот, кто полез в код страницы.
// Главная проверка — данные в базе после всех попыток те же, и ни одной попытки записи не было.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, get, cola, startSite, stopSite, launch, phone, signUp, sleep } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

const CODE = '5449000000996';
const isEditOpen = p => p.evaluate(() => !!document.querySelector('#sheet.open [data-sq]'));   // шторка с −/+ открыта?
const visible = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].some(e => e.offsetParent !== null), sel);

test('viewer видит снеки и кухню, но ничего не может изменить — даже в обход интерфейса', async () => {
  const { W, uid } = await freshWorld();
  const bob = await signUp('bob@test.dev');
  await put(W, { name: 'Snacks', owner: uid, members: { [uid]: 'owner', [bob.localId]: 'viewer' }, names: { [uid]: 'a@test.dev', [bob.localId]: 'bob@test.dev' } });
  await put(`users/${bob.localId}`, { current: uid, spaces: { [uid]: 'Snacks' } });   // bob сразу открывает склад alice
  await put(`${W}/items/i1`, cola({ barcode: CODE }));
  await put(`${W}/fridges/f1`, { id: 'f1', name: 'Fridge 1', created: 1 });
  await put(`${W}/kitchen/k1`, { id: 'k1', name: 'Milk', fridge: 'f1', qty: 5, icon: '🥛', created: 1 });

  const B = await phone(browser, 'B', 'bob@test.dev');
  await sleep(1500);
  assert.equal(await B.p.evaluate(() => document.documentElement.dataset.role), 'viewer');

  // 1) Видит всё: и снеки, и кухню
  assert.equal((await B.p.textContent('[data-qty="i1"] >> nth=0')).trim(), '10', 'viewer видит снеки');
  await B.p.click('button[data-v="kitchen"]'); await sleep(600);
  assert.match(await B.p.evaluate(() => document.getElementById('v-kitchen').innerText), /Milk/, 'viewer видит кухню');

  // 2) Кнопок правки нет нигде
  await B.p.click('button[data-v="stock"]'); await sleep(400);
  for (const sel of ['#fab', '.scan', '#typeCode', '#runBtn', '[data-act="bulk"]'])
    assert.equal(await visible(B.p, sel), false, `на складе не видно ${sel}`);
  await B.p.click('.tabs button[data-v="home"]'); await sleep(400);
  for (const sel of ['#home .scan', '#home [data-act="run"]'])
    assert.equal(await visible(B.p, sel), false, `на Главной не видно ${sel}`);
  await B.p.click('button[data-v="more"]'); await sleep(400);
  for (const sel of ['#impBtn', '#impTxt', 'label[for=impFile]'])
    assert.equal(await visible(B.p, sel), false, `в More не видно ${sel} (восстановление копии)`);

  // 3) Тап по товару и продукту кухни — правка не открывается
  await B.p.click('button[data-v="stock"]'); await sleep(400);
  await B.p.click('#v-stock [data-open="i1"] >> nth=0'); await sleep(500);
  assert.equal(await isEditOpen(B.p), false, 'тап по товару не открывает −/+');
  await B.p.click('button[data-v="kitchen"]'); await sleep(400);
  await B.p.click('[data-kopen="k1"] >> nth=0'); await sleep(500);
  assert.equal(await B.p.evaluate(() => document.getElementById('sheet').classList.contains('open')), false, 'тап по продукту кухни не открывает правку');

  // 4) В обход: скрытая кнопка «ввести штрихкод» -> код колы -> правка открываться не должна
  await B.p.click('button[data-v="stock"]'); await sleep(400);
  await B.p.evaluate(() => document.getElementById('typeCode').click());   // кнопка спрятана, жмём из кода
  await sleep(400);
  if (await B.p.evaluate(() => !!document.getElementById('tcIn'))) {
    await B.p.fill('#tcIn', CODE); await B.p.click('#tcOk'); await sleep(600);
  }
  assert.equal(await isEditOpen(B.p), false, 'обходной путь через штрихкод не открывает −/+');
  // даже если бы открылась — жмём −1, где можем
  if (await isEditOpen(B.p)) { await B.p.click('#sheet [data-sq="-1"]'); await sleep(1500); }

  // 5) В обход: восстановление копии (кнопка спрятана) — подсовываем «пустую» копию
  await B.p.click('button[data-v="more"]'); await sleep(300);
  await B.p.evaluate(() => {
    document.getElementById('impTxt').value = JSON.stringify({ items: {}, logs: {}, kitchen: { fridges: {}, items: {}, logs: {} } });
    document.getElementById('impBtn').click();
  });
  await sleep(2000);

  // 6) Главное: в базе всё как было, а у bob на телефоне — тоже
  const i = await get(`${W}/items/i1`), k = await get(`${W}/kitchen/k1`), f = await get(`${W}/fridges/f1`);
  assert.equal(i && i.qty, 10, 'кола в базе не изменилась');
  assert.equal(k && k.qty, 5, 'молоко в базе не изменилось');
  assert.ok(f, 'холодильник в базе на месте');
  await B.p.click('button[data-v="stock"]'); await sleep(400);
  assert.equal((await B.p.textContent('[data-qty="i1"] >> nth=0')).trim(), '10', 'у bob на телефоне тоже 10');
  // ни одной попытки записи (база бы ответила «нет доступа») и ни одной ошибки страницы
  assert.deepEqual(B.bad, []);
});
