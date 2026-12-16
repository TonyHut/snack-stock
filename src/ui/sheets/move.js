// Шторка товара (открывается тапом по карточке склада).
// Сверху — быстрые −/+ (сразу по одной штуке, как раньше были на карточке).
// Ниже — «привезли» (+) или «отнёс в автомат» (−) со счётчиком для больших партий.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { openSheet, closeSheet, counterHtml, wireCounter, onSheetRefresh } from '../sheet.js';
import { picHtml } from '../pic.js';
import { change } from '../actions.js';
import { countSheet } from './count.js';
import { itemSheet } from './item.js';
import { canEditOrSay } from '../edit-guard.js';

let lastDir = 'in'; // запоминаем последнее направление между открытиями

export function moveSheet(id) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const it = state.items[id];
  if (!it) return;
  let dir = lastDir;
  openSheet(`<div class="photo">${picHtml(it)}<div class="phead"><h3 style="margin:0">${esc(it.name)}</h3><span class="sub">In stock</span>
     <div class="ctl"><button class="pm" data-sq="-1" aria-label="Take one">−</button><span class="q" data-qty="${esc(id)}" id="mQty">${esc(it.qty)}</span><button class="pm add" data-sq="1" aria-label="Add one">+</button></div></div></div>
   <div class="seg" style="margin-top:14px"><button class="out${dir === 'out' ? ' on' : ''}" data-dir="out">− Took to machine</button><button class="in${dir === 'in' ? ' on' : ''}" data-dir="in">+ Delivery arrived</button></div>
   ${counterHtml('m', 'Tap while you count')}
   <p class="after" id="mAfter"></p>
   <button class="btn wide" id="mOk">Save</button>
   <div class="acts" style="margin-top:10px"><button class="btn ghost" id="mCount">Set exact count</button><button class="btn ghost" id="mEdit">Edit item</button></div>`);
  const n = wireCounter('m', 0, () => upd());
  const qty = () => (state.items[id] || it).qty; // всегда свежее: могли нажать −/+, Undo или пришло из облака
  const upd = () => {
    $('mQty').textContent = qty();
    $('sheet').querySelector('[data-sq="-1"]').disabled = !qty();
    const a = dir === 'in' ? qty() + n() : Math.max(0, qty() - n());
    $('mAfter').textContent = `After: ${a}`;
    $('mOk').textContent = dir === 'in' ? `Add ${n()}` : `Take ${n()}`;
  };
  $('sheet').querySelectorAll('[data-dir]').forEach(b => b.onclick = () => {
    dir = lastDir = b.dataset.dir;
    $('sheet').querySelectorAll('[data-dir]').forEach(x => x.classList.toggle('on', x === b));
    upd();
  });
  upd();
  onSheetRefresh(upd); // render() после change()/Undo/облака обновит цифру и «After»
  $('sheet').querySelectorAll('[data-sq]').forEach(b => b.onclick = () => change(id, +b.dataset.sq));
  $('mOk').onclick = () => { if (n()) { closeSheet(); change(id, dir === 'in' ? n() : -n()); } };
  $('mCount').onclick = () => countSheet(id);
  $('mEdit').onclick = () => itemSheet(id);
}
