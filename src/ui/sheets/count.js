// Шторка «точное количество»: после пересчёта полки. Разница пишется в историю.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { openSheet, closeSheet } from '../sheet.js';
import { change } from '../actions.js';
import { canEditOrSay } from '../edit-guard.js';

export function countSheet(id) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const it = state.items[id];
  openSheet(`<h3>Exact count: ${esc(it.name)}</h3><p class="note">Use after you counted the shelf. The difference is logged.</p>
    <div class="big"><input id="cN" type="number" inputmode="numeric" min="0" value="${esc(it.qty)}"></div><button class="btn wide" id="cOk">Save count</button>`);
  $('cOk').onclick = () => {
    const v = Math.max(0, parseInt($('cN').value) || 0);
    closeSheet();
    change(id, v - it.qty, 'count');
  };
}
