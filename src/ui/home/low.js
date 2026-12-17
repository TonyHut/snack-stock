// Блок «Running low»: что на исходе на складе и на кухне. Тап по складу — Order, по кухне — список покупок кухни.
import { esc } from '../../core/utils.js';
import { sortedItems, isLow } from '../../modules/inventory/inventory.js';
import { kitchenItems, isKitchenLow } from '../../modules/kitchen/kitchen.js';
import { picHtml } from '../pic.js';
import { CHEVRON } from '../icons.js';
import { blockCard } from './block.js';

const SHOW = 6; // сколько фото в ряд, остальные — «+N»
const strip = list => list.slice(0, SHOW).map(it => `<span class="lm">${picHtml(it)}<i>${esc(it.qty)}</i></span>`).join('')
  + (list.length > SHOW ? `<span class="lm more">+${list.length - SHOW}</span>` : '');
const row = (label, list, attr) => !list.length ? ''
  : `<button class="hl" ${attr}><span class="hl-t">${label} · <b>${list.length}</b></span><span class="hl-p">${strip(list)}</span>${CHEVRON}</button>`;
const fewestFirst = (a, b) => a.qty - b.qty || a.name.localeCompare(b.name);

export const low = {
  id: 'low',
  render() {
    const stock = sortedItems().filter(isLow).sort(fewestFirst), kitchen = kitchenItems().filter(isKitchenLow).sort(fewestFirst);
    const body = stock.length || kitchen.length
      ? row('Stock', stock, 'data-v="order"') + row('Kitchen', kitchen, 'data-act="korder"')
      : '<p class="hb-ok">Nothing is running low.</p>';
    return blockCard('low', 'Running low', body);
  },
};
