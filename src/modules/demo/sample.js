// Пример данных для демо-режима: склад автомата, кухня с двумя холодильниками и немного истории.
// Без HTML. Формат тот же, что у настоящих данных (см. docs/ARCHITECTURE.md, раздел «Данные»).
import { monthKey } from '../../core/utils.js';
import { guess } from '../inventory/guess.js';
import { DEFAULT_FRIDGE, MACHINES } from '../../core/config.js';

const DAY = 864e5;

// [название, тип, количество, фото из assets/demo/] — фото похожих товаров из Open Food Facts (лицензия CC BY-SA)
const STOCK = [
  ['Coca-Cola 0.5L', 'Drink', 36, 'coca-cola'], ['Fanta Orange 0.5L', 'Drink', 18, 'fanta'],
  ['Evian 0.5L', 'Drink', 42, 'evian'], ['S.Pellegrino 1L', 'Drink', 8, 'pellegrino'],
  ['Red Bull 250ml', 'Drink', 24, 'red-bull'], ['Monster Energy 500ml', 'Drink', 4, 'monster'],
  ['Snickers 50g', 'Snack', 30, 'snickers'], ['Mars 51g', 'Snack', 6, 'mars'],
  ['Lay\'s Nature 155g', 'Snack', 15, 'lays'], ['Pringles Original', 'Snack', 0, 'pringles'],
  ['Oreo Original', 'Snack', 9, 'oreo'], ['Kinder Surprise', 'Snack', 20, 'kinder'],
];
// [название, холодильник, количество, фото]
const KITCHEN = [
  ['Camembert President', 'f1', 2, 'camembert'], ['Mayonnaise Thomy', 'f1', 1, 'mayonnaise'],
  ['Badoit 1L', 'f1', 6, 'badoit'],
  ['Ristorante Mozzarella', 'f2', 3, 'pizza-mozzarella'], ['Ristorante Speciale', 'f2', 1, 'pizza-speciale'],
];
// Фото уже без фона (PNG с прозрачностью, как после «Clean» в приложении), поэтому cut: true
const photo = key => `demo/${key}.png`;

// Склад (итерация 38): 5 недель истории, чтобы блоки Главной было видно. Почти каждый день — заход к автомату
// (у каждого товара свой темп, на этой неделе часть товаров уходит быстрее), раз в неделю — привоз,
// сегодня — Red Bull «−1 −1 −1» подряд (история показывает их одной строкой). Kinder не продаётся — он «без движения».
// Остаток в каждой записи считается назад от текущего, поэтому история сходится с тем, что на складе.
const RATES = [3, 1, 2, 1, 2, 1, 3, 1, 1, 1, 1, 0]; // штук за заход, по порядку STOCK
const HIST_DAYS = 35;
function stockHistory(items, now) {
  const list = Object.values(items), raw = [];
  for (let day = HIST_DAYS; day >= 0; day--) {
    if (day % 7 === 3) continue; // в этот день к автомату не ездил
    const load = now - day * DAY - 3 * 36e5; // за 3 часа до «сейчас» в тот день
    list.forEach((it, i) => {
      if (!RATES[i]) return;
      const n = RATES[i] + ((day + i) % 3 === 0 ? 1 : 0) + (day < 7 && i % 2 ? 1 : 0);
      raw.push({ t: load + i * 6e4, item: it, d: -n, k: 'out', machine: MACHINES[0].id });
    });
    if (day % 7 === 5) list.forEach((it, i) => { if (RATES[i]) raw.push({ t: load - 36e5 + i * 6e4, item: it, d: it.cat === 'Drink' ? 24 : 20, k: 'in' }); });
  }
  const rb = list.find(it => it.name.startsWith('Red Bull'));
  for (let j = 0; j < 3; j++) raw.push({ t: now - 40 * 6e4 + j * 3e4, item: rb, d: -1, k: 'out', machine: MACHINES[0].id });
  // назад от «сейчас»: after = остаток после события; привоз, который увёл бы остаток в минус, пропускаем
  const qty = Object.fromEntries(list.map(it => [it.id, it.qty])), logs = {};
  raw.sort((a, b) => b.t - a.t).forEach((r, i) => {
    const after = qty[r.item.id], before = after - r.d;
    if (before < 0) return;
    qty[r.item.id] = before;
    const e = { id: 'demo-h' + i, t: r.t, item: r.item.id, name: r.item.name, d: r.d, after, k: r.k };
    if (r.machine) e.machine = r.machine;
    (logs[monthKey(r.t)] = logs[monthKey(r.t)] || []).push(e);
  });
  return logs;
}

// Кухня: пара событий за последние дни. by — видно, кто изменил.
function history(items, now, kitchen) {
  const logs = {};
  const list = Object.values(items);
  list.slice(0, 6).forEach((it, i) => {
    const t = now - (i % 3) * DAY - (i + 1) * 36e5;
    const d = i % 2 ? -(2 + i) : 6 + i;
    const e = { id: 'demo-e' + i, t, item: it.id, name: it.name, d, after: it.qty, k: d > 0 ? 'in' : 'out' };
    if (kitchen) { e.fridge = it.fridge; e.by = { uid: 'demo', name: i % 2 ? 'chef' : 'tonny' }; }
    else if (d < 0) e.machine = MACHINES[0].id;
    (logs[monthKey(t)] = logs[monthKey(t)] || []).push(e);
  });
  return logs;
}

export function sampleStock(now = Date.now()) {
  const items = {};
  STOCK.forEach(([name, cat, qty, pic], i) => {
    const id = 'demo-s' + i;
    items[id] = { id, name, cat, qty, icon: guess(name).icon, photo: photo(pic), cut: true, created: now - 40 * DAY };
  });
  return { items, logs: stockHistory(items, now) };
}

export function sampleKitchen(now = Date.now()) {
  const fridges = {
    [DEFAULT_FRIDGE.id]: { ...DEFAULT_FRIDGE, created: now - 30 * DAY },
    f2: { id: 'f2', name: 'Freezer', created: now - 29 * DAY },
  };
  const items = {};
  KITCHEN.forEach(([name, fridge, qty, pic], i) => {
    const id = 'demo-k' + i;
    items[id] = { id, name, fridge, qty, icon: guess(name).icon, photo: photo(pic), cut: true, created: now - 20 * DAY };
  });
  return { fridges, items, logs: history(items, now, true) };
}
