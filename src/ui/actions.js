// Действия пользователя, которые меняют остаток: логика + перерисовка + toast с Undo.
import { changeQty } from '../modules/inventory/inventory.js';
import { changeKitchenQty } from '../modules/kitchen/kitchen.js';
import { render } from './render.js';
import { toast } from './toast.js';
import { bumpCount } from './fx.js';
import { canEditOrSay } from './edit-guard.js';

export function change(id, delta, why) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const r = changeQty(id, delta, why);
  if (!r) return;
  render();
  bumpCount(id, r.d);
  toast(`${r.d > 0 ? '+' : '−'}${Math.abs(r.d)} ${r.item.name} · now ${r.after}`, () => { r.undo(); render(); });
}

// То же для кухни: одна функция показа, разные модули с одинаковым ответом { item, d, after, undo }
export function changeKitchen(id, delta, why) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const r = changeKitchenQty(id, delta, why);
  if (!r) return;
  render();
  bumpCount(id, r.d);
  toast(`${r.d > 0 ? '+' : '−'}${Math.abs(r.d)} ${r.item.name} · now ${r.after}`, () => { r.undo(); render(); });
}
