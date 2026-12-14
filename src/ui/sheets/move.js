// Шторка товара: «привезли» (+) или «отнёс в автомат» (−) со счётчиком.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { openSheet, closeSheet, counterHtml, wireCounter } from '../sheet.js';
import { picHtml } from '../pic.js';
import { change } from '../actions.js';
import { countSheet } from './count.js';
import { itemSheet } from './item.js';

let lastDir = 'in'; // запоминаем последнее направление между открытиями

export function moveSheet(id) {
  const it = state.items[id];
  if (!it) return;
  let dir = lastDir;
  openSheet(`<div class="photo">${picHtml(it)}<div><h3 style="margin:0">${esc(it.name)}</h3><span class="sub">In stock: <b>${esc(it.qty)}</b></span></div></div>
   <div class="seg" style="margin-top:14px"><button class="out${dir === 'out' ? ' on' : ''}" data-dir="out">− Took to machine</button><button class="in${dir === 'in' ? ' on' : ''}" data-dir="in">+ Delivery arrived</button></div>
   ${counterHtml('m', 'Tap while you count')}
   <p class="after" id="mAfter"></p>
   <button class="btn wide" id="mOk">Save</button>
   <div class="acts" style="margin-top:10px"><button class="btn ghost" id="mCount">Set exact count</button><button class="btn ghost" id="mEdit">Edit item</button></div>`);
  const n = wireCounter('m', 0, () => upd());
  const upd = () => {
    const a = dir === 'in' ? it.qty + n() : Math.max(0, it.qty - n());
    $('mAfter').textContent = `After: ${a}`;
    $('mOk').textContent = dir === 'in' ? `Add ${n()}` : `Take ${n()}`;
  };
  $('sheet').querySelectorAll('[data-dir]').forEach(b => b.onclick = () => {
    dir = lastDir = b.dataset.dir;
    $('sheet').querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('on', x === b));
    upd();
  });
  upd();
  $('mOk').onclick = () => { if (n()) { closeSheet(); change(id, dir === 'in' ? n() : -n()); } };
  $('mCount').onclick = () => countSheet(id);
  $('mEdit').onclick = () => itemSheet(id);
}
