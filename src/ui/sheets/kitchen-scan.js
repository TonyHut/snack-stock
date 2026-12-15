// Скан на вкладке кухни: штрихкод -> открыть продукт кухни или создать новый (в открытом холодильнике).
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { findKitchenByBarcode } from '../../modules/kitchen/kitchen.js';
import { toast, hideToast } from '../toast.js';
import { kitchenMoveSheet } from './kitchen-move.js';
import { kitchenItemSheet } from './kitchen-item.js';

const openFridge = () => (state.kFilter !== 'All' && state.kFilter !== 'Low') ? state.kFilter : undefined;

export function initKitchenScan() {
  $('kScanFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    toast('Reading barcode…');
    const code = await scanCode(f);
    hideToast();
    if (!code) { toast('Barcode not recognised. Try again, or add the product by hand.'); return; }
    const hit = findKitchenByBarcode(code);
    if (hit) kitchenMoveSheet(hit.id); else kitchenItemSheet(null, { barcode: code, fridge: openFridge() });
  };
}
export const newKitchenItem = () => kitchenItemSheet(null, { fridge: openFridge() });
