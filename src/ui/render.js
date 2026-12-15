// Главная перерисовка: шапка со сводкой + открытая вкладка.
import { $ } from '../core/utils.js';
import { state } from '../core/state.js';
import { sortedItems, isLow } from '../modules/inventory/inventory.js';
import { renderStock, resortStock } from './views/stock.js';
import { renderOrder, resetOrder } from './views/order.js';
import { renderHist } from './views/history.js';
import { renderMore } from './views/more.js';
import { renderBadge } from './account-badge.js';
import { renderRunButton } from './sheets/restock.js';
import { waveIn } from './fx.js';
import { refreshSheet } from './sheet.js';

export function render() {
  const all = sortedItems(), low = all.filter(isLow);
  $('sItems').textContent = all.length;
  $('sUnits').textContent = all.reduce((s, i) => s + (+i.qty || 0), 0);
  $('sLow').textContent = low.length;
  const b = $('badge');
  b.textContent = low.length;
  b.classList.toggle('hide', !low.length);
  renderStock(all, low);
  waveIn({ resume: true }); // перерисовка посреди волны не обрывает её
  if (state.view === 'order') renderOrder();
  if (state.view === 'hist') renderHist();
  renderMore();
  renderBadge();
  renderRunButton();
  refreshSheet(); // например, шторка товара показывает свежее количество после Undo
}

export function showWarn(t) {
  const w = $('warn');
  w.textContent = t;
  w.style.display = t ? 'block' : 'none';
}

// Пересортировать склад и перерисовать (фильтр, поиск)
export function resort() { resortStock(); render(); }

const VIEWS = ['stock', 'order', 'hist', 'more'];
export function show(v) {
  state.view = v;
  for (const s of VIEWS) $('v-' + s).classList.toggle('hide', s !== v);
  $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('fab').classList.toggle('hide', v !== 'stock');
  if (v === 'order') resetOrder();
  if (v === 'stock') resortStock();
  render();
  scrollTo(0, 0);
  if (v === 'stock') waveIn();
}

export function renderHistIfOpen() { if (state.view === 'hist') renderHist(); }
