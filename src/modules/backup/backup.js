// Модуль резервной копии: данные -> JSON-текст и обратно.
// С итерации 15 в копии есть и кухня (поле kitchen). В старых копиях его нет — тогда кухню не трогаем.
import { state } from '../../core/state.js';
import { pad } from '../../core/utils.js';
import { saveItem, deleteItem, saveLocal, saveKitchenLocal, uploadEvents, saveKitchenDoc, KITCHEN_COLLS } from '../../core/storage.js';

export const backupText = () =>
  JSON.stringify({ app: 'snack-stock', v: 1, at: new Date().toISOString(), items: state.items, logs: state.logs, kitchen: state.kitchen });

export const backupFilename = (d = new Date()) =>
  `snack-stock-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;

// Полностью заменяет данные содержимым копии. Возвращает число товаров или бросает ошибку.
export function restoreBackup(txt) {
  const s = JSON.parse(txt);
  if (!s || typeof s.items !== 'object') throw new Error('not a backup');
  for (const id of Object.keys(state.items)) if (!s.items[id]) deleteItem(id);
  for (const it of Object.values(s.items)) if (it && it.id && it.name) saveItem({ ...it, qty: Math.max(0, +it.qty || 0) });
  state.logs = s.logs || {};
  saveLocal();
  uploadEvents(state.logs); // в облако — каждое событие копии отдельным документом
  if (s.kitchen && typeof s.kitchen.items === 'object') restoreKitchen(s.kitchen);
  return Object.keys(s.items).length;
}

function restoreKitchen(k) {
  for (const part of ['fridges', 'items']) {
    const next = k[part] || {};
    for (const id of Object.keys(state.kitchen[part])) if (!next[id]) saveKitchenDoc(part, id, null);
    for (const x of Object.values(next)) if (x && x.id && x.name) saveKitchenDoc(part, x.id, part === 'items' ? { ...x, qty: Math.max(0, +x.qty || 0) } : x);
  }
  state.kitchen.logs = k.logs || {};
  saveKitchenLocal();
  uploadEvents(state.kitchen.logs, KITCHEN_COLLS.logs);
}
