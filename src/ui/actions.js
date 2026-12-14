// Действия пользователя, которые меняют остаток: логика + перерисовка + toast с Undo.
import { changeQty } from '../modules/inventory/inventory.js';
import { render } from './render.js';
import { toast } from './toast.js';
import { bumpCount } from './fx.js';

export function change(id, delta, why) {
  const r = changeQty(id, delta, why);
  if (!r) return;
  render();
  bumpCount(id, r.d);
  toast(`${r.d > 0 ? '+' : '−'}${Math.abs(r.d)} ${r.item.name} · now ${r.after}`, () => { r.undo(); render(); });
}
