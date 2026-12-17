// Заказ: текст закупки, ссылка WhatsApp, раскладка по фото (src/modules/order/order.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderText, whatsappUrl, defaultLine, lineQty, photoGroups, familyOf, stepLine } from '../src/modules/order/order.js';
import { ORDER_DEFAULT, LOW_STOCK } from '../src/core/config.js';

const it = (id, name, qty, cat = 'Snack') => ({ id, name, qty, cat });

test('defaultLine: ничего не отмечено, количество — только у заканчивающихся', () => {
  assert.deepEqual(defaultLine(it('a', 'A', LOW_STOCK)), { on: false, n: ORDER_DEFAULT });
  assert.deepEqual(defaultLine(it('b', 'B', LOW_STOCK + 1)), { on: false, n: 0 });
  assert.equal(lineQty({ n: 0 }), ORDER_DEFAULT);
  assert.equal(lineQty({ n: 3 }), 3);
});

test('orderText: только отмеченные, меньше штук — выше, дата в заголовке', () => {
  const items = [it('a', 'Mars', 5), it('b', 'Bounty', 1), it('c', 'Twix', 0)];
  const ord = { a: { on: true, n: 2 }, b: { on: true, n: 0 }, c: { on: false, n: 9 } };
  const { text, count } = orderText(items, ord, new Date(2026, 11, 3));
  assert.equal(count, 2);
  assert.equal(text, `Shopping list 03.12:\n• Bounty × ${ORDER_DEFAULT}\n• Mars × 2`);
});

test('orderText: ничего не отмечено', () => {
  assert.deepEqual(orderText([it('a', 'Mars', 5)], {}), { text: 'Nothing ticked yet.', count: 0 });
});

test('whatsappUrl: текст закодирован', () => {
  assert.equal(whatsappUrl('a b\n×'), 'https://wa.me/?text=a%20b%0A%C3%97');
});

test('photoGroups: по 4 на фото, похожие рядом', () => {
  const lines = ['Red Bull 250', 'Cola', 'Red Bull Sugarfree', 'Water still', 'Water sparkling', 'Fanta', 'Red Bull Zero']
    .map((name, i) => ({ it: it('i' + i, name, 1, 'Drink'), n: 1 }));
  const g = photoGroups(lines);
  assert.deepEqual(g.map(x => x.length), [4, 3]);
  const first = g[0].map(l => familyOf(l.it));
  assert.equal(first.filter(f => f.endsWith('|red')).length, 3); // все Red Bull на одном фото
});

test('stepLine: + отмечает строку, − до нуля снимает галочку, меньше нуля не бывает', () => {
  assert.deepEqual(stepLine({ on: false, n: ORDER_DEFAULT }, 1), { on: true, n: ORDER_DEFAULT + 1 }, 'заканчивается: 10 → 11 и галочка');
  assert.deepEqual(stepLine({ on: false, n: 0 }, 1), { on: true, n: 1 }, 'пустая строка: + даёт 1');
  assert.deepEqual(stepLine({ on: true, n: 2 }, -1), { on: true, n: 1 });
  assert.deepEqual(stepLine({ on: true, n: 1 }, -1), { on: false, n: 0 }, 'до нуля — галочка снята');
  assert.deepEqual(stepLine({ on: false, n: 0 }, -1), { on: false, n: 0 }, 'меньше нуля не уходит');
  assert.deepEqual(stepLine({ on: false, n: NaN }, 1), { on: true, n: 1 }, 'мусор в поле считаем нулём');
});

