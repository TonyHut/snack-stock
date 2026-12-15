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
  ['Snickers 50g', 'Snack', 30, 'snickers'], ['Twix 50g', 'Snack', 12, 'twix'], ['Mars 51g', 'Snack', 6, 'mars'],
  ['Lay\'s Nature 155g', 'Snack', 15, 'lays'], ['Pringles Original', 'Snack', 0, 'pringles'],
  ['Oreo Original', 'Snack', 9, 'oreo'], ['Kinder Surprise', 'Snack', 20, 'kinder'],
];
// [название, холодильник, количество, фото]
const KITCHEN = [
  ['Camembert President', 'f1', 2, 'camembert'], ['Mayonnaise Thomy', 'f1', 1, 'mayonnaise'],
  ['Badoit 1L', 'f1', 6, 'badoit'],
  ['Ristorante Mozzarella', 'f2', 3, 'pizza-mozzarella'], ['Ristorante Speciale', 'f2', 1, 'pizza-speciale'],
];
// Фото заранее вписаны в белую рамку 4:3 (как карточка), поэтому бутылки не обрезаются
const photo = key => `demo/${key}.jpg`;

// Пара событий истории за последние дни. byName — у кухни видно, кто изменил.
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
    items[id] = { id, name, cat, qty, icon: guess(name).icon, photo: photo(pic), created: now - 30 * DAY };
  });
  return { items, logs: history(items, now, false) };
}

export function sampleKitchen(now = Date.now()) {
  const fridges = {
    [DEFAULT_FRIDGE.id]: { ...DEFAULT_FRIDGE, created: now - 30 * DAY },
    f2: { id: 'f2', name: 'Freezer', created: now - 29 * DAY },
  };
  const items = {};
  KITCHEN.forEach(([name, fridge, qty, pic], i) => {
    const id = 'demo-k' + i;
    items[id] = { id, name, fridge, qty, icon: guess(name).icon, photo: photo(pic), created: now - 20 * DAY };
  });
  return { fridges, items, logs: history(items, now, true) };
}
