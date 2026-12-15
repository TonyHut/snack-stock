// Модуль склада: правила работы с остатками. Без HTML — только данные и логика.
import { state } from '../../core/state.js';
import { LOW_STOCK } from '../../core/config.js';
import { uid, monthKey } from '../../core/utils.js';
import { saveItem, saveLog } from '../../core/storage.js';
import { guess } from './guess.js';
import { defaultMachine } from '../machines/machines.js';

export const isLow = it => it.qty <= LOW_STOCK;

// Сначала заканчивающиеся, потом по алфавиту
export const sortedItems = () =>
  Object.values(state.items).sort((a, b) => (isLow(b) - isLow(a)) || a.name.localeCompare(b.name));

// Сравнение для sort: больше штук — выше, при равенстве — по алфавиту.
// qtyOf(it) — откуда брать количество (по умолчанию текущее it.qty).
export const byQtyDesc = (qtyOf = it => it.qty) => (a, b) =>
  (qtyOf(b) - qtyOf(a)) || a.name.localeCompare(b.name);

export const findByBarcode = (code, exceptId) =>
  Object.values(state.items).find(x => x.barcode === code && x.id !== exceptId);

// Изменить остаток на delta и записать в историю.
// extra — доп. поля записи истории, например { machine: 'm1' }.
// Каждое списание (out) идёт в какой-то автомат: если не указан — в автомат по умолчанию.
// Возвращает { item, d, after, undo } или null, если ничего не изменилось.
export function changeQty(id, delta, why, extra = {}) {
  const it = state.items[id];
  if (!it || !delta) return null;
  const before = it.qty, after = Math.max(0, before + delta), d = after - before;
  if (!d) return null;
  saveItem({ ...it, qty: after, upd: Date.now() });
  const k = why || (d > 0 ? 'in' : 'out');
  const e = { id: uid(), t: Date.now(), item: id, name: it.name, d, after, k, ...extra };
  if (k === 'out' && !e.machine) e.machine = defaultMachine().id;
  const mk = monthKey(e.t);
  (state.logs[mk] = state.logs[mk] || []).push(e);
  saveLog(mk);
  const undo = () => {
    const cur = state.items[id];
    if (cur) saveItem({ ...cur, qty: Math.max(0, cur.qty - d) });
    state.logs[mk] = (state.logs[mk] || []).filter(x => x.id !== e.id);
    saveLog(mk);
  };
  return { item: it, d, after, undo };
}

// «Snickers, 24» построчно -> новые товары. Возвращает сколько добавлено.
export function addMany(text) {
  let n = 0;
  for (const line of text.split('\n')) {
    const m = line.split(/[,;\t]/);
    const name = m[0].trim();
    if (!name) continue;
    if (Object.values(state.items).some(i => i.name.toLowerCase() === name.toLowerCase())) continue;
    const g = guess(name);
    saveItem({ id: uid(), name, cat: g.cat, icon: g.icon, photo: '', qty: Math.max(0, parseInt(m[1]) || 0), created: Date.now() });
    n++;
  }
  return n;
}
