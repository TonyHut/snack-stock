// Шторка продукта кухни (тап по карточке): быстрые −/+, «Bought» (+) / «Used» (−) со счётчиком,
// точное количество, редактирование. Каждое изменение — в историю кухни с тем, кто изменил.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { fridgeName, fridgeOf } from '../../modules/kitchen/kitchen.js';
import { openSheet, closeSheet, counterHtml, wireCounter, onSheetRefresh } from '../sheet.js';
import { picHtml } from '../pic.js';
import { changeKitchen } from '../actions.js';
import { kitchenItemSheet } from './kitchen-item.js';
import { canEditOrSay } from '../edit-guard.js';

let lastDir = 'in';

export function kitchenMoveSheet(id) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const it = state.kitchen.items[id];
  if (!it) return;
  let dir = lastDir;
  openSheet(`<div class="photo">${picHtml(it)}<div class="phead"><h3 style="margin:0">${esc(it.name)}</h3><span class="sub">${esc(fridgeName(fridgeOf(it)))}</span>
     <div class="ctl"><button class="pm" data-sq="-1" aria-label="Take one">−</button><span class="q" data-qty="${esc(id)}" id="kmQty">${esc(it.qty)}</span><button class="pm add" data-sq="1" aria-label="Add one">+</button></div></div></div>
   <div class="seg" style="margin-top:14px"><button class="out${dir === 'out' ? ' on' : ''}" data-dir="out">− Used</button><button class="in${dir === 'in' ? ' on' : ''}" data-dir="in">+ Bought</button></div>
   ${counterHtml('km', 'Tap while you count')}
   <p class="after" id="kmAfter"></p>
   <button class="btn wide" id="kmOk">Save</button>
   <div class="acts" style="margin-top:10px"><button class="btn ghost" id="kmCount">Set exact count</button><button class="btn ghost" id="kmEdit">Edit product</button></div>
   <div id="kmExact" class="hide" style="margin-top:12px"><div class="big"><input id="kmN" type="number" inputmode="numeric" min="0"></div><button class="btn wide" id="kmNOk">Save count</button></div>`);
  const n = wireCounter('km', 0, () => upd());
  const qty = () => (state.kitchen.items[id] || it).qty;
  const upd = () => {
    $('kmQty').textContent = qty();
    $('sheet').querySelector('[data-sq="-1"]').disabled = !qty();
    const a = dir === 'in' ? qty() + n() : Math.max(0, qty() - n());
    $('kmAfter').textContent = `After: ${a}`;
    $('kmOk').textContent = dir === 'in' ? `Add ${n()}` : `Take ${n()}`;
  };
  $('sheet').querySelectorAll('[data-dir]').forEach(b => b.onclick = () => {
    dir = lastDir = b.dataset.dir;
    $('sheet').querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('on', x === b));
    upd();
  });
  upd();
  onSheetRefresh(upd);
  $('sheet').querySelectorAll('[data-sq]').forEach(b => b.onclick = () => changeKitchen(id, +b.dataset.sq));
  $('kmOk').onclick = () => { if (n()) { closeSheet(); changeKitchen(id, dir === 'in' ? n() : -n()); } };
  // Точное количество — прямо в этой шторке, ниже (после пересчёта полки в холодильнике)
  $('kmCount').onclick = () => { $('kmExact').classList.remove('hide'); $('kmN').value = qty(); $('kmN').focus(); };
  $('kmNOk').onclick = () => {
    const v = Math.max(0, parseInt($('kmN').value) || 0);
    closeSheet();
    changeKitchen(id, v - qty(), 'count');
  };
  $('kmEdit').onclick = () => kitchenItemSheet(id);
}
