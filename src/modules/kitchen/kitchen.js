// Модуль кухни: холодильники и продукты в них, изменение количества с историей и Undo.
// Без HTML — только данные и правила. Склад автомата (state.items) не трогает.
// У каждой записи истории есть поле by — кто изменил (пригодится, когда появятся роли и второй человек).
import { state } from '../../core/state.js';
import { KITCHEN_LOW, DEFAULT_FRIDGE } from '../../core/config.js';
import { uid } from '../../core/utils.js';
import { saveKitchenDoc, bumpKitchenItem, setKitchenQty, addKitchenEvent, removeKitchenEvent } from '../../core/storage.js';
import { guess } from '../inventory/guess.js';

const K = () => state.kitchen;

export const isKitchenLow = it => it.qty <= KITCHEN_LOW;

// Холодильники по порядку создания. Если ни одного — показываем «Fridge 1» (создаётся при первом продукте).
export function fridges() {
  const list = Object.values(K().fridges).sort((a, b) => (a.created || 0) - (b.created || 0) || a.name.localeCompare(b.name));
  return list.length ? list : [DEFAULT_FRIDGE];
}
export const fridgeName = id => (K().fridges[id] || fridges().find(f => f.id === id) || { name: 'Fridge' }).name;

// Убедиться, что холодильник записан (нужно для «Fridge 1» по умолчанию)
function ensureFridge(id) {
  if (K().fridges[id]) return;
  const f = id === DEFAULT_FRIDGE.id ? DEFAULT_FRIDGE : { id, name: 'Fridge' };
  saveKitchenDoc('fridges', id, { ...f, created: Date.now() });
}

// Новый холодильник: «Fridge N», где N — следующий номер
export function addFridge(name) {
  ensureFridge(fridges()[0].id);
  const f = { id: uid(), name: (name || '').trim() || `Fridge ${Object.keys(K().fridges).length + 1}`, created: Date.now() };
  saveKitchenDoc('fridges', f.id, f);
  return f;
}
export function renameFridge(id, name) {
  ensureFridge(id);
  if (name.trim()) saveKitchenDoc('fridges', id, { ...K().fridges[id], name: name.trim() });
}
// Удалить можно только пустой холодильник и только если он не последний
export const canDeleteFridge = id => fridges().length > 1 && !Object.values(K().items).some(it => it.fridge === id);
export function deleteFridge(id) {
  if (!canDeleteFridge(id)) return false;
  saveKitchenDoc('fridges', id, null);
  return true;
}

// Продукты, по холодильникам
export const kitchenItems = () => Object.values(K().items);
// Продукт без холодильника (или холодильник удалили на другом телефоне) — показываем в первом
export const fridgeOf = it => (K().fridges[it.fridge] || it.fridge === DEFAULT_FRIDGE.id) ? it.fridge : fridges()[0].id;

export const findKitchenByBarcode = (code, exceptId) =>
  kitchenItems().find(x => x.barcode === code && x.id !== exceptId);

export function saveKitchenItem(it) {
  ensureFridge(it.fridge || fridges()[0].id);
  // Продукт уже есть -> правка: количество не трогаем (его мог поменять другой человек)
  saveKitchenDoc('items', it.id, { ...it, fridge: it.fridge || fridges()[0].id, icon: it.icon || guess(it.name).icon, upd: Date.now() },
    { keepQty: !!K().items[it.id] });
}
export const deleteKitchenItem = id => saveKitchenDoc('items', id, null);

// Кто меняет: { uid, name } вошедшего пользователя или null (телефон без входа)
export const actor = () => state.user ? { uid: state.user.uid, name: String(state.user.email || '').split('@')[0] } : null;

// Изменить количество на delta и записать в историю кухни. why: 'in' | 'out' | 'count'.
// Возвращает { item, d, after, undo } или null, если ничего не изменилось. Логика как у склада (inventory.changeQty).
export function changeKitchenQty(id, delta, why) {
  const it = K().items[id];
  if (!it || !delta) return null;
  const before = it.qty, after = Math.max(0, before + delta), d = after - before;
  if (!d) return null;
  const k = why || (d > 0 ? 'in' : 'out');
  const next = { ...it, qty: after, upd: Date.now() };
  if (k === 'count') setKitchenQty(next); else bumpKitchenItem(next, d); // как на складе: «прибавь d», пересчёт — точное число
  const e = { id: uid(), t: Date.now(), item: id, name: it.name, fridge: fridgeOf(it), d, after, k };
  const by = actor();
  if (by) e.by = by;
  addKitchenEvent(e);
  const undo = () => {
    const cur = K().items[id];
    if (cur) {
      const back = Math.max(0, cur.qty - d);
      bumpKitchenItem({ ...cur, qty: back, upd: Date.now() }, back - cur.qty);
    }
    removeKitchenEvent(e);
  };
  return { item: it, d, after, undo };
}

// Заказ на кухню: по умолчанию ничего не отмечено; у заканчивающихся подставлено 1.
export const kitchenDefaultLine = it => ({ on: false, n: isKitchenLow(it) ? 1 : 0 });
