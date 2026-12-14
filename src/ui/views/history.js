// Вкладка «History»: все + и − по дням.
import { $, esc, pad } from '../../core/utils.js';
import { recentEventsByDay } from '../../modules/history/history.js';
import { machineName } from '../../modules/machines/machines.js';

const dayLabel = k => {
  const today = new Date().toDateString(), yest = new Date(Date.now() - 864e5).toDateString();
  return k === today ? 'Today' : k === yest ? 'Yesterday' : new Date(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};
const kindLabel = e => e.k === 'count' ? 'stock count' : e.d > 0 ? 'arrived' : e.machine ? 'to ' + machineName(e.machine) : 'to machine';

export function renderHist() {
  const days = recentEventsByDay();
  if (!Object.keys(days).length) { $('hist').innerHTML = '<p class="empty">No changes yet. Every + and − shows up here.</p>'; return; }
  $('hist').innerHTML = Object.entries(days).map(([k, es]) => `<div class="day">${dayLabel(k)}</div>
    <div class="evs">${es.map(e => {
      const d = new Date(e.t);
      return `<div class="ev"><span class="d ${e.d > 0 ? 'in' : 'out'}">${e.d > 0 ? '+' : '−'}${Math.abs(e.d)}</span><span>${esc(e.name)}<span class="sub">${kindLabel(e)} · now ${esc(e.after)}</span></span><span class="tm">${pad(d.getHours())}:${pad(d.getMinutes())}</span></div>`;
    }).join('')}</div>`).join('');
}
