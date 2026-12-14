// Сканирование с главного экрана: фото -> код -> открыть товар или создать новый.
import { $ } from '../../core/utils.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { findByBarcode } from '../../modules/inventory/inventory.js';
import { openSheet, closeSheet } from '../sheet.js';
import { toast, hideToast } from '../toast.js';
import { moveSheet } from './move.js';
import { itemSheet } from './item.js';

export function handleCode(code) {
  const hit = findByBarcode(code);
  if (hit) moveSheet(hit.id); else itemSheet(null, { barcode: code });
}

export async function scanFile(f) {
  toast('Reading barcode…');
  const code = await scanCode(f);
  hideToast();
  if (!code) { typeCodeSheet(true); return; }
  handleCode(code);
}

export function typeCodeSheet(failed) {
  openSheet(`<h3>${failed ? 'Barcode not recognised' : 'Type the barcode'}</h3>
    <p class="note">${failed ? 'Try another photo: fill the frame with the barcode, hold the phone straight, avoid shine. Or type the digits printed under the barcode.' : 'Type the digits printed under the barcode.'}</p>
    ${failed ? '<label class="btn wide" style="margin:6px 0 4px;cursor:pointer">📷 Try another photo<input type="file" accept="image/*" capture="environment" id="tcFile" class="hide"></label>' : ''}
    <label class="f" for="tcIn">Digits</label><input class="in" id="tcIn" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="e.g. 5449000000996" style="font-size:22px;letter-spacing:1px">
    <button class="btn ${failed ? 'ghost' : ''} wide" id="tcOk" style="margin-top:12px">Use this barcode</button>`);
  if ($('tcFile')) $('tcFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { closeSheet(); scanFile(f); } };
  $('tcOk').onclick = () => {
    const v = $('tcIn').value.replace(/\D/g, '');
    if (v.length < 6) { $('tcIn').focus(); return; }
    closeSheet();
    handleCode(v);
  };
}

export function initScanButtons() {
  $('scanFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) scanFile(f); };
  $('typeCode').onclick = () => typeCodeSheet(false);
}
