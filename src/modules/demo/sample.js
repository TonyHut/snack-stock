// Пример данных для демо-режима: склад автомата, кухня с двумя холодильниками и немного истории.
// Без HTML. Формат тот же, что у настоящих данных (см. docs/ARCHITECTURE.md, раздел «Данные»).
import { monthKey } from '../../core/utils.js';
import { guess } from '../inventory/guess.js';
import { DEFAULT_FRIDGE, MACHINES } from '../../core/config.js';

const DAY = 864e5;

// [название, тип, количество]
const STOCK = [
  ['Coca-Cola 0.5L', 'Drink', 36], ['Fanta Orange 0.5L', 'Drink', 18], ['Water still 0.5L', 'Drink', 42],
  ['Water sparkling 0.5L', 'Drink', 8], ['Red Bull 250ml', 'Drink', 24], ['Monster Energy', 'Drink', 4],
  ['Snickers 50g', 'Snack', 30], ['Twix 50g', 'Snack', 12], ['KitKat 4 fingers', 'Snack', 6],
  ['Lay\'s Paprika', 'Snack', 15], ['Pringles Original', 'Snack', 0], ['Oreo cookies', 'Snack', 9],
  ['Chewing gum', 'Other', 20],
];
// [название, холодильник, количество]
const KITCHEN = [
  ['Milk 1L', 'f1', 4], ['Butter', 'f1', 2], ['Eggs 10 pcs', 'f1', 3], ['Cheese', 'f1', 1],
  ['Tomatoes', 'f1', 6], ['Ice cream', 'f2', 5], ['Frozen pizza', 'f2', 2], ['Ice cubes', 'f2', 1],
];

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
  STOCK.forEach(([name, cat, qty], i) => {
    const id = 'demo-s' + i;
    items[id] = { id, name, cat, qty, icon: guess(name).icon, photo: '', created: now - 30 * DAY };
  });
  return { items, logs: history(items, now, false) };
}

export function sampleKitchen(now = Date.now()) {
  const fridges = {
    [DEFAULT_FRIDGE.id]: { ...DEFAULT_FRIDGE, created: now - 30 * DAY },
    f2: { id: 'f2', name: 'Freezer', created: now - 29 * DAY },
  };
  const items = {};
  KITCHEN.forEach(([name, fridge, qty], i) => {
    const id = 'demo-k' + i;
    items[id] = { id, name, fridge, qty, icon: guess(name).icon, photo: '', created: now - 20 * DAY };
  });
  return { fridges, items, logs: history(items, now, true) };
}
