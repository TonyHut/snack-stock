// Строка истории (итерация 38): общая для вкладки History и блока «Recent changes» на Главной.
// e — группа из src/modules/history/group.js: d — сумма изменений, n — сколько их было, from — время первого.
import { esc, pad } from '../core/utils.js';
import { state } from '../core/state.js';
import { machineName } from '../modules/machines/machines.js';
import { fridgeName } from '../modules/kitchen/kitchen.js';

export const hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Ключ дня (toDateString) -> «Today» / «Yesterday» / «Tue 15 Dec»
export const dayLabel = k => {
  const today = new Date().toDateString(), yest = new Date(Date.now() - 864e5).toDateString();
  return k === today ? 'Today' : k === yest ? 'Yesterday' : new Date(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

const severalPeople = () => Object.keys(state.ws?.members || {}).length > 1;
const stockKind = e => (e.k === 'count' ? 'stock count' : e.d > 0 ? 'arrived' : e.machine ? 'to ' + machineName(e.machine) : 'to machine');
const kitchenKind = e => [e.k === 'count' ? 'count' : e.d > 0 ? 'bought' : 'used', fridgeName(e.fridge)].join(' · ');

// kitchen — строка кухни (по умолчанию по пометке src из latestChanges); time — своя подпись времени
export function evRow(e, { kitchen = e.src === 'kitchen', time } = {}) {
  const parts = [kitchen ? kitchenKind(e) : stockKind(e)];
  // «кто»: на кухне всегда, на складе — только если в складе больше одного человека
  if (e.by && (kitchen || severalPeople())) parts.push('by ' + e.by.name);
  if (e.n > 1) parts.push('×' + e.n);
  parts.push('now ' + e.after);
  const span = e.n > 1 && hm(e.from) !== hm(e.t) ? `${hm(e.from)}–${hm(e.t)}` : hm(e.t);
  const sign = e.d > 0 ? '+' : e.d < 0 ? '−' : '±';
  return `<div class="ev"><span class="d ${e.d > 0 ? 'in' : e.d < 0 ? 'out' : ''}">${sign}${Math.abs(e.d)}</span>`
    + `<span>${esc(e.name)}<span class="sub">${parts.map(esc).join(' · ')}</span></span>`
    + `<span class="tm">${esc(time ?? span)}</span></div>`;
}
