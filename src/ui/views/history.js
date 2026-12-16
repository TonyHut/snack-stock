// Вкладка «History»: все + и − по дням. Переключатель Stock / Kitchen — чья история.
import { $, esc, pad } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { recentEventsByDay } from '../../modules/history/history.js';
import { machineName } from '../../modules/machines/machines.js';
import { fridgeName } from '../../modules/kitchen/kitchen.js';

const dayLabel = k => {
  const today = new Date().toDateString(), yest = new Date(Date.now() - 864e5).toDateString();
  return k === today ? 'Today' : k === yest ? 'Yesterday' : new Date(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};
const kindLabel = e => (e.k === 'count' ? 'stock count' : e.d > 0 ? 'arrived' : e.machine ? 'to ' + machineName(e.machine) : 'to machine')
  + (e.by && Object.keys(state.ws?.members || {}).length > 1 ? ' · by ' + e.by.name : ''); // «кто» — только если в складе больше одного человека
// Кухня: «bought · Fridge 1 · by chef»
const kitchenLabel = e => [e.k === 'count' ? 'count' : e.d > 0 ? 'bought' : 'used', fridgeName(e.fridge), e.by && 'by ' + e.by.name]
  .filter(Boolean).map(esc).join(' · ');

export function renderHist() {
  const kitchen = state.histOf === 'kitchen';
  $('histOf').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.hof === state.histOf));
  const days = recentEventsByDay(400, kitchen ? state.kitchen.logs : state.logs);
  if (!Object.keys(days).length) { $('hist').innerHTML = '<p class="empty">No changes yet. Every + and − shows up here.</p>'; return; }
  $('hist').innerHTML = Object.entries(days).map(([k, es]) => `<div class="day">${dayLabel(k)}</div>
    <div class="evs">${es.map(e => {
      const d = new Date(e.t);
      return `<div class="ev"><span class="d ${e.d > 0 ? 'in' : 'out'}">${e.d > 0 ? '+' : '−'}${Math.abs(e.d)}</span><span>${esc(e.name)}<span class="sub">${kitchen ? kitchenLabel(e) : esc(kindLabel(e))} · now ${esc(e.after)}</span></span><span class="tm">${pad(d.getHours())}:${pad(d.getMinutes())}</span></div>`;
    }).join('')}</div>`).join('');
}
