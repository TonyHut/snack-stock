// Шторка «новый продукт / редактировать продукт» кухни: фото (общее поле photo-field), название,
// штрихкод, холодильник, начальное количество, удаление. Новый штрихкод ищется в Open Food Facts, как на складе.
import { $, esc, uid } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { fridges, fridgeOf, findKitchenByBarcode, saveKitchenItem, deleteKitchenItem } from '../../modules/kitchen/kitchen.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { openSheet, closeSheet, counterHtml, wireCounter } from '../sheet.js';
import { photoFieldHtml, wirePhotoField } from '../photo-field.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { confetti } from '../fx.js';
import { lookup as lookupProduct, fetchImage as fetchProductImage } from '../../providers/product-info/openfoodfacts.js';
import { canEditOrSay } from '../edit-guard.js';

// opt.barcode — новый продукт со сканера; opt.fridge — в какой холодильник по умолчанию
export function kitchenItemSheet(id, opt = {}) {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  const fs = fridges();
  const it = id ? { ...state.kitchen.items[id] }
    : { id: uid(), name: '', fridge: opt.fridge || fs[0].id, qty: 0, icon: '', photo: '', barcode: opt.barcode || '', created: Date.now() };
  if (id) it.fridge = fridgeOf(it);

  openSheet(`<h3>${id ? 'Edit product' : 'New kitchen product'}</h3>
    ${photoFieldHtml('ki', it)}
    <label class="f" for="kiName">Name</label><input class="in" id="kiName" value="${esc(it.name)}" placeholder="e.g. Milk 1L" autocomplete="off">
    <div class="bc">Barcode: <code id="kiBc">${esc(it.barcode || 'none')}</code><label class="btn ghost">${it.barcode ? 'Rescan' : 'Scan'}<input type="file" accept="image/*" capture="environment" id="kiBcFile" class="hide"></label></div>
    <label class="f">Fridge</label><div class="chips wrapchips" id="kiFr">${fs.map(f => `<button class="chip${it.fridge === f.id ? ' on' : ''}" data-f="${esc(f.id)}">${esc(f.name)}</button>`).join('')}</div>
    ${id ? '<p class="note">To change the count tap the product on the list, so it shows in history.</p>' : counterHtml('ki', 'in the fridge now')}
    <button class="btn wide" id="kiOk" style="margin-top:14px">${id ? 'Save' : 'Add product'}</button>
    ${id ? '<button class="btn danger wide" id="kiDel" style="margin-top:10px">Delete product</button>' : ''}`);
  $('sheet').dataset.for = it.id;

  const st = [];
  const stat = () => { $('kiStat').textContent = st.filter(Boolean).join(' '); };
  const photo = wirePhotoField('ki', it, msg => { st[0] = msg; stat(); });
  const qty = id ? null : wireCounter('ki', 0);

  $('kiFr').onclick = e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    it.fridge = b.dataset.f;
    $('kiFr').querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b));
  };

  // Новый штрихкод → название и фото из справочника
  if (!id && it.barcode) (async () => {
    st[1] = 'Looking up this barcode…'; stat();
    const info = await lookupProduct(it.barcode);
    if (!$('kiName') || $('sheet').dataset.for !== it.id) return;
    if (!info) { st[1] = 'Not found in the product database (or no internet). Type the name.'; stat(); return; }
    st[1] = 'Found in the product database. Check the name.';
    if (!$('kiName').value.trim()) $('kiName').value = info.name;
    stat();
    if (!it.photo && !photo.touched()) {
      const f = await fetchProductImage(info.imageUrl);
      if (f && !photo.touched() && $('sheet').dataset.for === it.id) photo.usePhoto(f);
    }
  })();

  $('kiBcFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    $('kiBc').textContent = 'reading…';
    const code = await scanCode(f);
    const other = code && findKitchenByBarcode(code, it.id);
    if (!code || other) {
      $('kiBc').textContent = it.barcode || 'none';
      toast(other ? `That barcode belongs to ${other.name}` : 'Barcode not recognised. Try again.');
      return;
    }
    it.barcode = code;
    $('kiBc').textContent = code;
  };

  $('kiOk').onclick = () => {
    const name = $('kiName').value.trim();
    if (!name) { $('kiName').focus(); $('kiName').placeholder = 'Type a name'; return; }
    it.name = name;
    if (!id) it.qty = qty();
    saveKitchenItem(it);
    closeSheet(); render();
    if (!id) confetti();
    toast(id ? 'Saved' : `Added ${name} · ${it.qty}`);
  };
  if (id) $('kiDel').onclick = () => {
    if ($('kiDel').dataset.sure) {
      const old = state.kitchen.items[id];
      deleteKitchenItem(id);
      closeSheet(); render();
      toast(`Deleted ${old.name}`, () => { saveKitchenItem(old); render(); });
    } else { $('kiDel').dataset.sure = 1; $('kiDel').textContent = 'Tap again to delete'; }
  };
}
