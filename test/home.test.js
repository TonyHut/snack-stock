// Тесты Главной (итерация 38): расчёты блоков (src/modules/home/stats.js) и группировка истории
// (src/modules/history/group.js). Только числа, без браузера. Запуск: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, outByItem, forecast, topSellers, weekNumbers, idleItems } from '../src/modules/home/stats.js';
import { groupEvents, latestChanges, GROUP_GAP } from '../src/modules/history/group.js';
import { sampleStock } from '../src/modules/demo/sample.js';

const NOW = new Date(2026, 11, 17, 15, 0).getTime();
const MIN = 60e3, H = 36e5;
let seq = 0;
// Событие истории: t — сколько миллисекунд назад от NOW
const ev = (item, d, ago, x = {}) => ({ id: 'e' + ++seq, t: NOW - ago, item, name: item, d, after: 0, k: d > 0 ? 'in' : 'out', ...x });
const logsOf = (...es) => ({ '2026-12': es });
const item = (id, qty, x = {}) => ({ id, name: id, qty, created: NOW - 60 * DAY, ...x });

test('outByItem: считает только списания в автомат за период', () => {
  const logs = logsOf(ev('cola', -3, 1 * DAY), ev('cola', -2, 2 * DAY), ev('cola', 10, 1 * DAY), ev('mars', -1, 9 * DAY),
    ev('cola', -5, H, { k: 'count' }));                                       // пересчёт полки — не продажа
  const m = outByItem(logs, NOW - 7 * DAY, NOW);
  assert.equal(m.get('cola'), 5);
  assert.equal(m.has('mars'), false, 'старше недели');
});

test('forecast: на сколько дней хватит, сначала то, что кончится раньше', () => {
  const items = { cola: item('cola', 10), mars: item('mars', 0), evian: item('evian', 40) };
  // история длиннее 14 дней — скорость делим на 14
  const logs = logsOf(ev('cola', -1, 20 * DAY), ev('cola', -14, 3 * DAY), ev('mars', -7, 2 * DAY), ev('evian', -14, DAY));
  const { rows, span } = forecast(items, logs, NOW);
  assert.equal(span, 14);
  assert.deepEqual(rows.map(r => r.item.id), ['mars', 'cola', 'evian'], 'нет в наличии — первым');
  assert.equal(rows[1].perDay, 1);
  assert.equal(rows[1].daysLeft, 10);
  assert.equal(rows[2].daysLeft, 40);
});

test('forecast: короткая история — скорость за сколько есть дней; пусто — пустой список', () => {
  const items = { cola: item('cola', 6) };
  const { rows, span } = forecast(items, logsOf(ev('cola', -6, 3 * DAY)), NOW);
  assert.equal(span, 3);
  assert.equal(rows[0].perDay, 2);
  assert.equal(rows[0].daysLeft, 3);
  assert.deepEqual(forecast(items, {}, NOW), { rows: [], span: 0 });
  assert.deepEqual(forecast({}, logsOf(ev('gone', -3, DAY)), NOW).rows, [], 'удалённый товар не показываем');
});

test('topSellers: топ за 7 дней и стрелка против прошлой недели', () => {
  const items = { a: item('a', 5), b: item('b', 5), c: item('c', 5), d: item('d', 5) };
  const logs = logsOf(
    ev('a', -10, DAY), ev('a', -4, 8 * DAY),   // a: 10 против 4 — вверх
    ev('b', -6, DAY), ev('b', -9, 9 * DAY),    // b: 6 против 9 — вниз
    ev('c', -6, 2 * DAY),                      // c: 6, на прошлой неделе не было — new
    ev('d', -2, DAY), ev('d', -2, 10 * DAY),   // d: поровну
  );
  const top = topSellers(items, logs, NOW);
  assert.deepEqual(top.map(t => [t.item.id, t.pcs, t.trend]), [['a', 10, 'up'], ['b', 6, 'down'], ['c', 6, 'new'], ['d', 2, 'same']]);
  assert.equal(topSellers(items, logs, NOW, 2).length, 2, 'не больше n');
});

test('weekNumbers: в автомат, привезли, заходы (меньше часа между списаниями — один заход)', () => {
  const logs = logsOf(
    ev('a', -3, 2 * DAY), ev('b', -2, 2 * DAY - 10 * MIN), ev('c', -1, 2 * DAY - 50 * MIN), // один заход
    ev('a', -4, DAY),                                                                       // второй
    ev('a', 24, 3 * DAY), ev('a', -1, H, { k: 'count' }),                                   // привоз; пересчёт не считаем
    ev('a', -9, 8 * DAY),                                                                   // старше недели
  );
  assert.deepEqual(weekNumbers(logs, NOW), { out: 10, arrived: 24, trips: 2 });
  assert.deepEqual(weekNumbers({}, NOW), { out: 0, arrived: 0, trips: 0 });
});

test('idleItems: 30+ дней без списаний, но только если история длиннее 30 дней', () => {
  const items = { a: item('a', 5), b: item('b', 12), c: item('c', 0), fresh: item('fresh', 9, { created: NOW - 5 * DAY }) };
  const logs = logsOf(ev('a', -1, 2 * DAY), ev('b', -1, 40 * DAY));
  assert.deepEqual(idleItems(items, logs, NOW).map(i => i.id), ['b'], 'a продаётся, c пустой, fresh новый');
  assert.deepEqual(idleItems(items, logsOf(ev('a', -1, 2 * DAY)), NOW), [], 'история короче 30 дней — не знаем');
});

test('groupEvents: −1 −1 −1 одного товара подряд — одна строка', () => {
  const es = [ // от новых к старым, как в истории
    ev('cola', -1, 1 * MIN, { machine: 'm1', after: 7 }),
    ev('cola', -1, 2 * MIN, { machine: 'm1', after: 8 }),
    ev('mars', -1, 3 * MIN, { machine: 'm1', after: 4 }),
    ev('cola', -1, 4 * MIN, { machine: 'm1', after: 9 }),
    ev('cola', 5, 5 * MIN, { after: 10 }),                          // привоз — другой вид, отдельно
    ev('cola', -2, 5 * MIN + GROUP_GAP + 1, { machine: 'm1' }),     // больше 30 минут до следующего — отдельно
  ];
  const g = groupEvents(es);
  assert.deepEqual(g.map(x => [x.item, x.d, x.n]), [['cola', -3, 3], ['mars', -1, 1], ['cola', 5, 1], ['cola', -2, 1]]);
  assert.equal(g[0].after, 7, 'остаток — после последнего изменения');
  assert.equal(g[0].t, NOW - MIN);
  assert.equal(g[0].from, NOW - 4 * MIN);
});

test('groupEvents: разные люди и разные автоматы не смешиваются', () => {
  const es = [ev('cola', -1, MIN, { by: { uid: 'u1' } }), ev('cola', -1, 2 * MIN, { by: { uid: 'u2' } }),
    ev('cola', -1, 3 * MIN, { by: { uid: 'u1' }, machine: 'm2' })];
  assert.equal(groupEvents(es).length, 3);
});

test('latestChanges: склад и кухня вместе, свежие сверху, с пометкой src', () => {
  const stock = logsOf(ev('cola', -1, 10 * MIN), ev('cola', -1, 11 * MIN));
  const kitchen = { '2026-12': [ev('milk', -1, 5 * MIN, { fridge: 'f1' })] };
  const r = latestChanges(stock, kitchen, 5);
  assert.deepEqual(r.map(x => [x.src, x.item, x.d]), [['kitchen', 'milk', -1], ['stock', 'cola', -2]]);
  assert.deepEqual(latestChanges({}, {}, 5), []);
});

test('демо: в истории 5 недель и все блоки Главной что-то показывают', () => {
  const { items, logs } = sampleStock(NOW);
  for (const e of Object.values(logs).flat()) assert.ok(e.after >= 0 && e.t <= NOW, 'остаток не уходит в минус, событий из будущего нет');
  assert.ok(forecast(items, logs, NOW).rows.length >= 5);
  assert.equal(topSellers(items, logs, NOW).length, 5);
  assert.ok(weekNumbers(logs, NOW).trips >= 3);
  assert.ok(idleItems(items, logs, NOW).length >= 1);
  assert.ok(groupEvents(Object.values(logs).flat().sort((a, b) => b.t - a.t)).some(g => g.n >= 3), 'есть пример «−1 ×3»');
});
