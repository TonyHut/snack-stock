// История (с итерации 38 открывается с Главной): все + и − по дням. Переключатель Stock / Kitchen — чья история.
// Подряд идущие изменения одного товара — одной строкой («−5 · ×5»), см. src/modules/history/group.js.
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { recentEventsByDay } from '../../modules/history/history.js';
import { groupEvents } from '../../modules/history/group.js';
import { evRow, dayLabel } from '../ev-row.js';

export function renderHist() {
  const kitchen = state.histOf === 'kitchen';
  $('histOf').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.hof === state.histOf));
  const days = recentEventsByDay(400, kitchen ? state.kitchen.logs : state.logs);
  if (!Object.keys(days).length) { $('hist').innerHTML = '<p class="empty">No changes yet. Every + and − shows up here.</p>'; return; }
  $('hist').innerHTML = Object.entries(days).map(([k, es]) => `<div class="day">${dayLabel(k)}</div>
    <div class="evs">${groupEvents(es).map(e => evRow(e, { kitchen })).join('')}</div>`).join('');
}
