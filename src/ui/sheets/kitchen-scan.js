// Скан на вкладке кухни: штрихкод -> открыть продукт кухни или создать новый (в открытом холодильнике).
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { findKitchenByBarcode } from '../../modules/kitchen/kitchen.js';
import { scanFile, typeCodeSheet } from './barcode.js';
import { cameraHelp, guardScan } from './camera-help.js';
import { kitchenMoveSheet } from './kitchen-move.js';
import { kitchenItemSheet } from './kitchen-item.js';

const openFridge = () => (state.kFilter !== 'All' && state.kFilter !== 'Low') ? state.kFilter : undefined;

export function initKitchenScan() {
  // Тот же сканер, что на складе (шторка с причиной, если не вышло), но найденный код ищем в кухне
  $('kScanFile').onchange = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) scanFile(f, handleKitchenCode);
  };
  const help = { onFile: f => scanFile(f, handleKitchenCode), onType: () => typeCodeSheet('', handleKitchenCode) };
  $('kCamHelp').onclick = () => cameraHelp(help);
  guardScan($('kScanFile'), help);
}
function handleKitchenCode(code) {
  const hit = findKitchenByBarcode(code);
  if (hit) kitchenMoveSheet(hit.id); else kitchenItemSheet(null, { barcode: code, fridge: openFridge() });
}
export const newKitchenItem = () => kitchenItemSheet(null, { fridge: openFridge() });
