// Модуль «загрузка автомата»: собираем список «что беру со склада», потом списываем всё разом.
// Список сохраняется на телефоне, так что случайно закрытая шторка ничего не теряет.
// Без HTML — только данные и правила.
import { state } from '../../core/state.js';
import { changeQty } from '../inventory/inventory.js';
import { defaultMachine } from '../machines/machines.js';
import { DEMO } from '../../core/demo.js';

const KEY = 'snackstock.run'; // отдельный ключ, основные данные (snackstock.v1) не трогаем

let run = load(); // { machine: 'm1', lines: { itemId: количество } }

function load() {
  if (DEMO) return { machine: defaultMachine().id, lines: {} }; // в демо список не сохраняется
  try { const r = JSON.parse(localStorage.getItem(KEY)); if (r && r.lines) return r; } catch (e) { /* пусто */ }
  return { machine: defaultMachine().id, lines: {} };
}
const save = () => { if (DEMO) return; try { localStorage.setItem(KEY, JSON.stringify(run)); } catch (e) { /* место кончилось */ } };

// Строки загрузки: только существующие товары, в порядке добавления
export const runLines = () =>
  Object.entries(run.lines).filter(([id]) => state.items[id]).map(([id, n]) => ({ item: state.items[id], n }));

export const runTotal = () => runLines().reduce((s, l) => s + l.n, 0);

// Нельзя взять больше, чем есть на складе
export function setRunQty(id, n) {
  const it = state.items[id];
  if (!it) return;
  const v = Math.max(0, Math.min(n, it.qty));
  if (v) run.lines[id] = v; else delete run.lines[id];
  save();
}
export const addToRun = (id, n = 1) => setRunQty(id, (run.lines[id] || 0) + n);
export const runQty = id => run.lines[id] || 0;
export const clearRun = () => { run = { machine: run.machine, lines: {} }; save(); };

// Списать всё со склада в автомат. Возвращает { items, pcs, undo } или null, если списывать нечего.
export function commitRun() {
  const done = [];
  for (const { item, n } of runLines()) {
    const r = changeQty(item.id, -n, 'out', { machine: run.machine });
    if (r) done.push(r);
  }
  if (!done.length) return null;
  const pcs = done.reduce((s, r) => s - r.d, 0);
  clearRun();
  return { items: done.length, pcs, machine: run.machine, undo: () => done.reverse().forEach(r => r.undo()) };
}
