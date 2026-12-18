// Итерация 40: −/+ у количества во вкладке Order. Тапы меняют число и галочку, текст заказа сразу пересчитывается.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { freshWorld, put, cola, startSite, stopSite, launch, phone, sleep } from './helpers.js';

let browser;
before(async () => { await startSite(); browser = await launch(); });
after(async () => { await browser?.close(); stopSite(); });

test('Order: + и − меняют количество и галочку, текст заказа пересчитывается', async () => {
  const { W } = await freshWorld();
  await put(`${W}/items/i1`, cola({ qty: 4 }));                                    // заканчивается: по умолчанию 10, без галочки
  await put(`${W}/items/i2`, cola({ id: 'i2', name: 'Kinder', cat: 'Snack', qty: 30 })); // хватает: пусто
  const A = await phone(browser, 'A');
  await A.p.click('.tabs button[data-v="order"]'); await sleep(500);
  const val = id => A.p.inputValue(`#ordList [data-on="${id}"]`);
  const ticked = id => A.p.isChecked(`#ordList [data-oc="${id}"]`);
  const plus = id => A.p.click(`#ordList [data-ostep="${id}"][data-d="1"]`);
  const minus = id => A.p.click(`#ordList [data-ostep="${id}"][data-d="-1"]`);

  assert.equal(await val('i1'), '10');
  assert.equal(await ticked('i1'), false);
  await plus('i1'); await plus('i1'); await minus('i1');
  assert.equal(await val('i1'), '11', '10 + 1 + 1 − 1');
  assert.equal(await ticked('i1'), true, 'нажал — строка отмечена');
  assert.match(await A.p.textContent('#ordText'), /Cola × 11/);

  await plus('i2');
  assert.equal(await val('i2'), '1');
  assert.equal(await ticked('i2'), true);
  await minus('i2');
  assert.equal(await val('i2'), '', 'до нуля — поле пустое');
  assert.equal(await ticked('i2'), false, 'и галочка снята');
  assert.doesNotMatch(await A.p.textContent('#ordText'), /Kinder/);
  assert.deepEqual(A.bad, []);
  await A.ctx.close();
});
