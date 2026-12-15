// Шторка «новый товар / редактировать товар»: фото с удалением фона, название,
// штрихкод, категория, начальное количество, удаление.
import { $, esc, uid } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { CATS } from '../../core/config.js';
import { saveItem, deleteItem } from '../../core/storage.js';
import { guess } from '../../modules/inventory/guess.js';
import { findByBarcode } from '../../modules/inventory/inventory.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { shrink } from '../../modules/photo/shrink.js';
import { cutout, isCutoutReady } from '../../modules/photo/cutout.js';
import { openSheet, closeSheet, counterHtml, wireCounter } from '../sheet.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { confetti } from '../fx.js';
import { moveSheet } from './move.js';
import { lookup as lookupProduct, fetchImage as fetchProductImage } from '../../providers/product-info/openfoodfacts.js';

export function itemSheet(id, opt = {}) {
  // Редактируем копию: в хранилище попадёт только после «Save»
  const it = id ? { ...state.items[id] } : { id: uid(), name: '', cat: 'Snack', qty: 0, icon: '', photo: '', barcode: opt.barcode || '', created: Date.now() };
  const unlinked = Object.values(state.items).filter(x => !x.barcode).sort((a, b) => a.name.localeCompare(b.name));

  openSheet(`<h3>${id ? 'Edit item' : opt.barcode ? 'New product' : 'New item'}</h3>
    ${!id && opt.barcode && unlinked.length ? `<div class="card" style="padding:10px 12px"><label class="f" for="iLink" style="margin-top:0">Already in your list? Attach this barcode to it:</label><select class="in" id="iLink"><option value="">No, it is a new product</option>${unlinked.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>` : ''}
    <div class="photo"><label class="slot pic" id="iPic"><input type="file" accept="image/*" id="iFile" class="hide"></label>
    <div style="flex:1"><div class="ptog hide" id="iTog"><button data-pv="cut">Clean</button><button data-pv="orig">Original</button></div>
    <div class="pstat" id="iStat">${it.photo ? 'Tap the photo to retake it.' : 'Tap to photograph the front of the product. The background is removed for you.'}</div></div></div>
    <label class="f" for="iName">Name</label><input class="in" id="iName" value="${esc(it.name)}" placeholder="e.g. Snickers 50g" autocomplete="off">
    <div class="bc">Barcode: <code id="iBc">${esc(it.barcode || 'none')}</code><label class="btn ghost">${it.barcode ? 'Rescan' : 'Scan'}<input type="file" accept="image/*" capture="environment" id="iBcFile" class="hide"></label></div>
    <div class="two hide" id="iBcType" style="margin-top:6px"><input class="in" id="iBcIn" inputmode="numeric" placeholder="Digits under the barcode"><button class="btn ghost" id="iBcSet">Set</button></div>
    <label class="f">Type</label><div class="seg seg3" id="iCat">${CATS.map(c => `<button data-c="${c}"${it.cat === c ? ' class="on"' : ''}>${c}</button>`).join('')}</div>
    ${id ? '<p class="note">To change the count tap the product on the list, so it shows in history.</p>' : counterHtml('i', 'in stock now')}
    <button class="btn wide" id="iOk" style="margin-top:14px">${id ? 'Save' : 'Add item'}</button>
    ${id ? '<button class="btn danger wide" id="iDel" style="margin-top:10px">Delete item</button>' : ''}`);

  $('sheet').dataset.for = it.id; // чья это шторка (для ответов, которые придут позже)

  // --- фото ---
  const fileIn = $('iFile');
  const pic = () => {
    const el = $('iPic');
    el.classList.toggle('cut', !!(it.photo && it.cut));
    el.classList.toggle('none', !it.photo);
    el.innerHTML = it.photo ? `<img src="${esc(it.photo)}" alt="">` : '<span><span class="cam">📷</span>Tap to take photo</span>';
    el.appendChild(fileIn);
  };
  pic();
  const qty = id ? null : wireCounter('i', 0);

  const setCat = c => { it.cat = c; $('iCat').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.c === c)); };
  $('iCat').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; setCat(b.dataset.c); };

  let vers = {}, job = 0;
  const st = [];
  const stat = () => { $('iStat').textContent = st.filter(Boolean).join(' '); };
  const setV = v => {
    if (!vers[v]) return;
    it.photo = vers[v]; it.cut = v === 'cut';
    $('iTog').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pv === v));
    pic();
  };
  $('iTog').onclick = e => { const b = e.target.closest('[data-pv]'); if (b) setV(b.dataset.pv); };

  // Обработка фото: уменьшить, показать, убрать фон. Общая для фото с камеры и из справочника.
  const usePhoto = async f => {
    const my = ++job; // если сделали новое фото, пока старое обрабатывалось, — старое игнорируем
    vers = {};
    $('iTog').classList.add('hide');
    try { vers.orig = await shrink(f); setV('orig'); } catch (err) { toast('Could not read that photo'); return; }
    st[0] = isCutoutReady() ? 'Removing background…' : 'Removing background (first time downloads about 20 MB)…';
    stat();
    try {
      const c = await cutout(f);
      if (my !== job) return;
      vers.cut = c;
      $('iTog').classList.remove('hide');
      setV('cut');
      st[0] = '';
    } catch (err) {
      if (my !== job) return;
      st[0] = err && err.weak ? 'Could not find the item clearly, so the original photo is kept.' : 'Background removal is not available here, so the original photo is kept.';
    }
    stat();
  };
  fileIn.onchange = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) usePhoto(f);
  };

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
    if (!it.photo && job === 0) {
      const f = await fetchProductImage(info.imageUrl);
      if (f && job === 0 && $('sheet').dataset.for === it.id) usePhoto(f);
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
    saveItem({ ...x, barcode: it.barcode });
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
    saveItem(it);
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
