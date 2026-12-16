// Шторка «новый товар / редактировать товар»: фото с удалением фона, название,
// штрихкод, категория, начальное количество, удаление.
import { $, esc, uid } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { CATS } from '../../core/config.js';
import { saveItem, deleteItem } from '../../core/storage.js';
import { guess } from '../../modules/inventory/guess.js';
import { findByBarcode } from '../../modules/inventory/inventory.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { openSheet, closeSheet, counterHtml, wireCounter } from '../sheet.js';
import { photoFieldHtml, wirePhotoField } from '../photo-field.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { confetti } from '../fx.js';
import { moveSheet } from './move.js';
import { lookup as lookupProduct, fetchImage as fetchProductImage } from '../../providers/product-info/openfoodfacts.js';
import { canEditOrSay } from '../edit-guard.js';

export function itemSheet(id, opt = {}) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  // Редактируем копию: в хранилище попадёт только после «Save»
  const it = id ? { ...state.items[id] } : { id: uid(), name: '', cat: 'Snack', qty: 0, icon: '', photo: '', barcode: opt.barcode || '', created: Date.now() };
  const unlinked = Object.values(state.items).filter(x => !x.barcode).sort((a, b) => a.name.localeCompare(b.name));

  openSheet(`<h3>${id ? 'Edit item' : opt.barcode ? 'New product' : 'New item'}</h3>
    ${!id && opt.barcode && unlinked.length ? `<div class="card" style="padding:10px 12px"><label class="f" for="iLink" style="margin-top:0">Already in your list? Attach this barcode to it:</label><select class="in" id="iLink"><option value="">No, it is a new product</option>${unlinked.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>` : ''}
    ${photoFieldHtml('i', it)}
    <label class="f" for="iName">Name</label><input class="in" id="iName" value="${esc(it.name)}" placeholder="e.g. Snickers 50g" autocomplete="off">
    <div class="bc">Barcode: <code id="iBc">${esc(it.barcode || 'none')}</code><label class="btn ghost">${it.barcode ? 'Rescan' : 'Scan'}<input type="file" accept="image/*" capture="environment" id="iBcFile" class="hide"></label></div>
    <div class="two hide" id="iBcType" style="margin-top:6px"><input class="in" id="iBcIn" inputmode="numeric" placeholder="Digits under the barcode"><button class="btn ghost" id="iBcSet">Set</button></div>
    <label class="f">Type</label><div class="seg seg3" id="iCat">${CATS.map(c => `<button data-c="${c}"${it.cat === c ? ' class="on"' : ''}>${c}</button>`).join('')}</div>
    ${id ? '<p class="note">To change the count tap the product on the list, so it shows in history.</p>' : counterHtml('i', 'in stock now')}
    <button class="btn wide" id="iOk" style="margin-top:14px">${id ? 'Save' : 'Add item'}</button>
    ${id ? '<button class="btn danger wide" id="iDel" style="margin-top:10px">Delete item</button>' : ''}`);

  $('sheet').dataset.for = it.id; // чья это шторка (для ответов, которые придут позже)

  // --- фото ---
  const st = [];
  const stat = () => { $('iStat').textContent = st.filter(Boolean).join(' '); };
  const photo = wirePhotoField('i', it, msg => { st[0] = msg; stat(); });
  const qty = id ? null : wireCounter('i', 0);

  const setCat = c => { it.cat = c; $('iCat').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.c === c)); };
  $('iCat').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; setCat(b.dataset.c); };

  // --- справочник товаров: новый штрихкод -> название, тип и фото ---
  if (!id && it.barcode) (async () => {
    st[1] = 'Looking up this barcode…'; stat();
    const info = await lookupProduct(it.barcode);
    if (!$('iName') || $('sheet').dataset.for !== it.id) return; // шторку уже закрыли или открыли другую
    if (!info) { st[1] = 'Not found in the product database (or no internet). Type the name.'; stat(); return; }
    st[1] = 'Found in the product database. Check the name.';
    if (!$('iName').value.trim()) $('iName').value = info.name;
    if (info.cat) setCat(info.cat);
    stat();
    if (!it.photo && !photo.touched()) {
      const f = await fetchProductImage(info.imageUrl);
      if (f && !photo.touched() && $('sheet').dataset.for === it.id) photo.usePhoto(f);
    }
  })();

  // --- штрихкод ---
  $('iBcFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    $('iBc').textContent = 'reading…';
    const code = await scanCode(f);
    if (!code) { $('iBc').textContent = it.barcode || 'none'; $('iBcType').classList.remove('hide'); toast('Barcode not recognised. Try again or type the digits.'); return; }
    const other = findByBarcode(code, it.id);
    if (other) { $('iBc').textContent = it.barcode || 'none'; toast(`That barcode belongs to ${other.name}`); return; }
    it.barcode = code;
    $('iBc').textContent = code;
  };
  $('iBcSet').onclick = () => {
    const v = $('iBcIn').value.replace(/\D/g, '');
    if (v.length < 6) return;
    const other = findByBarcode(v, it.id);
    if (other) { toast(`That barcode belongs to ${other.name}`); return; }
    it.barcode = v;
    $('iBc').textContent = v;
    $('iBcType').classList.add('hide');
  };
  if ($('iLink')) $('iLink').onchange = () => {
    const v = $('iLink').value; if (!v) return;
    const x = state.items[v]; if (!x) return;
    saveItem({ ...x, barcode: it.barcode }, { keepQty: true });
    closeSheet(); render();
    toast(`Barcode attached to ${x.name}`);
    moveSheet(v);
  };

  // --- сохранить / удалить ---
  $('iOk').onclick = () => {
    const name = $('iName').value.trim();
    if (!name) { $('iName').focus(); $('iName').placeholder = 'Type a name'; return; }
    it.name = name;
    it.icon = it.icon || guess(name).icon;
    if (!id) it.qty = qty();
    saveItem(it, { keepQty: !!id }); // правка: количество не трогаем — его мог поменять другой человек
    closeSheet(); render();
    if (!id) confetti();
    toast(id ? 'Saved' : `Added ${name} · ${it.qty}`);
  };
  if (id) $('iDel').onclick = () => {
    if ($('iDel').dataset.sure) {
      const old = state.items[id];
      deleteItem(id);
      closeSheet(); render();
      toast(`Deleted ${old.name}`, () => { saveItem(old); render(); });
    } else { $('iDel').dataset.sure = 1; $('iDel').textContent = 'Tap again to delete'; }
  };
}
