// Главная перерисовка: шапка со сводкой + открытая вкладка.
import { $ } from '../core/utils.js';
import { state } from '../core/state.js';
import { sortedItems, isLow } from '../modules/inventory/inventory.js';
import { renderStock, resortStock } from './views/stock.js';
import { renderKitchen, resortKitchen, kitchenSummary } from './views/kitchen.js';
import { renderOrder, resetOrder } from './views/order.js';
import { renderHist } from './views/history.js';
import { renderMore } from './views/more.js';
import { renderBadge } from './account-badge.js';
import { renderRunButton } from './sheets/restock.js';
import { waveIn } from './fx.js';
import { refreshSheet } from './sheet.js';

export function render() {
  const all = sortedItems(), low = all.filter(isLow);
  // Шапка: на вкладке кухни — сводка кухни, иначе — склада
  const sum = state.view === 'kitchen' ? kitchenSummary()
    : { items: all.length, units: all.reduce((s, i) => s + (+i.qty || 0), 0), low: low.length };
  $('sItems').textContent = sum.items;
  $('sUnits').textContent = sum.units;
  $('sLow').textContent = sum.low;
  $('sUnitsL').textContent = state.view === 'kitchen' ? 'in fridges' : 'in stock';
  const b = $('badge');
  b.textContent = low.length;
  b.classList.toggle('hide', !low.length);
  renderStock(all, low);
  if (state.view === 'kitchen') renderKitchen();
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

// Пересортировать склад (или кухню) и перерисовать (фильтр, поиск)
export function resort() { resortStock(); resortKitchen(); render(); }

const VIEWS = ['stock', 'kitchen', 'order', 'hist', 'more'];
export function show(v) {
  state.view = v;
  for (const s of VIEWS) $('v-' + s).classList.toggle('hide', s !== v);
  $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  // Кнопка «+» внизу: на складе — товар, на кухне — продукт
  $('fab').classList.toggle('hide', v !== 'stock' && v !== 'kitchen');
  $('fab').dataset.act = v === 'kitchen' ? 'kadd' : 'add';
  $('fab').textContent = v === 'kitchen' ? '+ Product' : '+ Item';
  if (v === 'order') resetOrder();
  if (v === 'stock') resortStock();
  if (v === 'kitchen') resortKitchen();
  render();
  scrollTo(0, 0);
  if (v === 'stock' || v === 'kitchen') waveIn();
}

export function renderHistIfOpen() { if (state.view === 'hist') renderHist(); }
