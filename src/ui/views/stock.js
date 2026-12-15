// Вкладка «Stock»: фильтры, поиск и сетка товаров по категориям.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { CATS } from '../../core/config.js';
import { isLow, byQtyDesc } from '../../modules/inventory/inventory.js';
import { picHtml } from '../pic.js';

const card = it => `<div class="gc${isLow(it) ? ' low' : ''}">
      <button class="gp" data-open="${esc(it.id)}" aria-label="${esc(it.name)}">${picHtml(it)}</button>
      <button class="gn" data-open="${esc(it.id)}">${esc(it.name)}</button>
      <div class="gs">${isLow(it) ? (it.qty ? 'Running low' : 'Out of stock') : ''}</div>
      <div class="ctl"><button class="pm" data-dq="${esc(it.id)}" data-d="-1" aria-label="Take one">−</button><button class="q" data-open="${esc(it.id)}">${esc(it.qty)}</button><button class="pm add" data-dq="${esc(it.id)}" data-d="1" aria-label="Add one">+</button></div>
    </div>`;

// Порядок «больше → меньше» запоминается: пока жмёшь −/+, карточка не уезжает из-под пальца.
// Список пересортировывается, когда открываешь вкладку Stock, меняешь фильтр или ищешь.
let frozen = {}; // id -> количество на момент сортировки
export function resortStock() { frozen = {}; }
const byQty = byQtyDesc(it => frozen[it.id] ??= it.qty);

export function renderStock(all, low) {
  const filter = state.filter;
  $('chips').innerHTML = ['All', 'Low', ...CATS]
    .map(c => `<button class="chip${filter === c ? ' on' : ''}" data-chip="${c}">${c}${c === 'Low' && low.length ? ' · ' + low.length : ''}</button>`).join('');
  const q = $('q').value.trim().toLowerCase();
  const shown = all.filter(it => (filter === 'All' || (filter === 'Low' ? isLow(it) : it.cat === filter)) && (!q || it.name.toLowerCase().includes(q)));
  $('empty').classList.toggle('hide', all.length > 0);
  $('list').innerHTML = all.length && !shown.length
    ? '<p class="empty">Nothing matches.</p>'
    : CATS.map(c => {
      const g = shown.filter(it => (CATS.includes(it.cat) ? it.cat : 'Other') === c).sort(byQty);
      return g.length ? `<h3 class="grp">${c === 'Other' ? 'Other' : c + 's'} · ${g.length}</h3><div class="grid">${g.map(card).join('')}</div>` : '';
    }).join('');
}
