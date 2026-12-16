// Шторка холодильника: добавить новый или переименовать / удалить (только пустой).
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { addFridge, renameFridge, deleteFridge, canDeleteFridge, fridgeName } from '../../modules/kitchen/kitchen.js';
import { openSheet, closeSheet } from '../sheet.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { canEditOrSay } from '../edit-guard.js';

// id не задан — новый холодильник
export function fridgeSheet(id) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const canDel = id && canDeleteFridge(id);
  openSheet(`<h3>${id ? 'Fridge' : 'New fridge'}</h3>
    <label class="f" for="frName">Name</label><input class="in" id="frName" value="${id ? esc(fridgeName(id)) : ''}" placeholder="e.g. Fridge 2, Freezer, Shelf" autocomplete="off">
    <button class="btn wide" id="frOk" style="margin-top:14px">${id ? 'Save' : 'Add fridge'}</button>
    ${id ? (canDel ? '<button class="btn danger wide" id="frDel" style="margin-top:10px">Delete fridge</button>'
      : '<p class="note">A fridge can be deleted only when it is empty and is not the last one.</p>') : ''}`);
  $('frOk').onclick = () => {
    if (id) renameFridge(id, $('frName').value);
    else state.kFilter = addFridge($('frName').value).id; // сразу открываем новый холодильник
    closeSheet(); render();
    toast(id ? 'Saved' : 'Fridge added');
  };
  if (canDel) $('frDel').onclick = () => {
    if (!$('frDel').dataset.sure) { $('frDel').dataset.sure = 1; $('frDel').textContent = 'Tap again to delete'; return; }
    deleteFridge(id);
    state.kFilter = 'All';
    closeSheet(); render();
    toast('Fridge deleted');
  };
}
