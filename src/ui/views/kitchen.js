// Вкладка «Kitchen»: холодильники как фильтр-вкладки, сетка продуктов, скан, заказ.
// Устроена как Stock, но данные свои (state.kitchen), а вместо типов Snack/Drink/Other — холодильники.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { byQtyDesc } from '../../modules/inventory/inventory.js';
import { fridges, fridgeOf, kitchenItems, isKitchenLow } from '../../modules/kitchen/kitchen.js';
import { picHtml } from '../pic.js';

// Карточка как на складе (те же CSS-классы), только data-kopen вместо data-open
const card = it => `<div class="gc${isKitchenLow(it) ? ' low' : ''}">
      <button class="gp" data-kopen="${esc(it.id)}" aria-label="${esc(it.name)}">${picHtml(it)}</button>
      <button class="gn" data-kopen="${esc(it.id)}">${esc(it.name)}</button>
      <div class="gf"><span class="gs">${isKitchenLow(it) ? (it.qty ? 'Low' : 'Out') : ''}</span><button class="q" data-kopen="${esc(it.id)}" data-qty="${esc(it.id)}">${esc(it.qty)}</button></div>
    </div>`;

// Порядок «больше → меньше» замораживается, как на складе: карточка не уезжает, пока меняешь количество
let frozen = {};
export function resortKitchen() { frozen = {}; }
const byQty = byQtyDesc(it => frozen[it.id] ??= it.qty);

export function renderKitchen() {
  const all = kitchenItems(), fs = fridges();
  const low = all.filter(isKitchenLow);
  let f = state.kFilter;
  if (f !== 'All' && f !== 'Low' && !fs.some(x => x.id === f)) f = state.kFilter = 'All'; // холодильник удалили
  $('kChips').innerHTML = [['All', 'All'], ['Low', 'Low' + (low.length ? ' · ' + low.length : '')], ...fs.map(x => [x.id, x.name])]
    .map(([id, label]) => `<button class="chip${f === id ? ' on' : ''}" data-kchip="${esc(id)}">${esc(label)}</button>`).join('')
    + '<button class="chip add" data-act="kfridge" aria-label="Add fridge">+ Fridge</button>';
  const isFridge = f !== 'All' && f !== 'Low';
  $('kFridgeEdit').classList.toggle('hide', !isFridge);
  const q = $('kq').value.trim().toLowerCase();
  const shown = all.filter(it => (f === 'All' || (f === 'Low' ? isKitchenLow(it) : fridgeOf(it) === f)) && (!q || it.name.toLowerCase().includes(q)));
  $('kEmpty').classList.toggle('hide', all.length > 0);
  $('kList').innerHTML = all.length && !shown.length
    ? `<p class="empty">${isFridge && !q ? 'This fridge is empty. Scan a product or tap + Product.' : 'Nothing matches.'}</p>`
    : fs.map(x => {
      const g = shown.filter(it => fridgeOf(it) === x.id).sort(byQty);
      return g.length ? `<h3 class="grp">${esc(x.name)} · ${g.length}</h3><div class="grid">${g.map(card).join('')}</div>` : '';
    }).join('');
}

// Шапка на вкладке кухни: сводка по кухне
export function kitchenSummary() {
  const all = kitchenItems();
  return { items: all.length, units: all.reduce((s, i) => s + (+i.qty || 0), 0), low: all.filter(isKitchenLow).length };
}
