// Сканирование с главного экрана: фото -> код -> открыть товар или создать новый.
import { $ } from '../../core/utils.js';
import { readBarcode, WHY_TEXT } from '../../modules/scanner/barcode.js';
import { showTech } from '../error-popup.js';
import { findByBarcode } from '../../modules/inventory/inventory.js';
import { openSheet, closeSheet } from '../sheet.js';
import { toast, hideToast } from '../toast.js';
import { moveSheet } from './move.js';
import { itemSheet } from './item.js';
import { cameraHelp, guardScan } from './camera-help.js';

export function handleCode(code) {
  const hit = findByBarcode(code);
  if (hit) moveSheet(hit.id); else itemSheet(null, { barcode: code });
}

// Фото -> штрихкод -> onCode(цифры). Не вышло — шторка с причиной, новым фото и вводом цифр.
// onCode по умолчанию — склад; кухня передаёт свой.
export async function scanFile(f, onCode = handleCode) {
  toast('Reading barcode…');
  const { code, why } = await readBarcode(f);
  hideToast();
  if (!code) { typeCodeSheet(why || 'none', onCode); return; }
  onCode(code);
}

// Номер ошибки из журнала для владельца (ERR-SCAN-0N), чтобы найти её в More → Errors
const WHY_CODE = { read: 'ERR-SCAN-01', lib: 'ERR-SCAN-02', image: 'ERR-SCAN-03', none: 'ERR-SCAN-04' };

// why — причина неудачи ('lib' | 'image' | 'read' | 'none') или пусто, если человек сам решил ввести цифры
export function typeCodeSheet(why, onCode = handleCode) {
  const failed = !!why;
  openSheet(`<h3>${failed ? 'Barcode not recognised' : 'Type the barcode'}</h3>
    <p class="note">${failed ? `${WHY_TEXT[why] || WHY_TEXT.none} Or type the digits printed under the barcode.${showTech() ? ` <b>${WHY_CODE[why] || ''}</b>` : ''}` : 'Type the digits printed under the barcode.'}</p>
    ${failed ? '<label class="btn wide" style="margin:6px 0 4px;cursor:pointer">📷 Try another photo<input type="file" accept="image/*" capture="environment" id="tcFile" class="hide"></label>' : ''}
    <label class="f" for="tcIn">Digits</label><input class="in" id="tcIn" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="e.g. 5449000000996" style="font-size:22px;letter-spacing:1px">
    <button class="btn ${failed ? 'ghost' : ''} wide" id="tcOk" style="margin-top:12px">Use this barcode</button>`);
  if ($('tcFile')) $('tcFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { closeSheet(); scanFile(f, onCode); } };
  $('tcOk').onclick = () => {
    const v = $('tcIn').value.replace(/\D/g, '');
    if (v.length < 6) { $('tcIn').focus(); return; }
    closeSheet();
    onCode(v);
  };
}

export function initScanButtons() {
  $('scanFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) scanFile(f); };
  $('typeCode').onclick = () => typeCodeSheet('');
  const help = { onFile: f => scanFile(f), onType: () => typeCodeSheet('') };
  $('camHelp').onclick = () => cameraHelp(help);
  guardScan($('scanFile'), help);
}
