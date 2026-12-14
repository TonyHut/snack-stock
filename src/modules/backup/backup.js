// Модуль резервной копии: данные -> JSON-текст и обратно.
import { state } from '../../core/state.js';
import { pad } from '../../core/utils.js';
import { saveItem, deleteItem, saveLog } from '../../core/storage.js';

export const backupText = () =>
  JSON.stringify({ app: 'snack-stock', v: 1, at: new Date().toISOString(), items: state.items, logs: state.logs });

export const backupFilename = (d = new Date()) =>
  `snack-stock-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;

// Полностью заменяет данные содержимым копии. Возвращает число товаров или бросает ошибку.
export function restoreBackup(txt) {
  const s = JSON.parse(txt);
  if (!s || typeof s.items !== 'object') throw new Error('not a backup');
  for (const id of Object.keys(state.items)) if (!s.items[id]) deleteItem(id);
  for (const it of Object.values(s.items)) if (it && it.id && it.name) saveItem({ ...it, qty: Math.max(0, +it.qty || 0) });
  state.logs = s.logs || {};
  for (const mk of Object.keys(state.logs)) saveLog(mk);
  return Object.keys(s.items).length;
}
