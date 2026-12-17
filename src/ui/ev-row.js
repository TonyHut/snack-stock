// Строка истории (итерация 38): общая для вкладки History и блока «Recent changes» на Главной.
// e — группа из src/modules/history/group.js: d — сумма изменений, n — сколько их было, from — время первого.
// Итерация 39: слева фото товара, справа число (зелёное + / красное −) и время под ним — как в выписке банка.
import { esc, pad } from '../core/utils.js';
import { state } from '../core/state.js';
import { machineName } from '../modules/machines/machines.js';
import { fridgeName } from '../modules/kitchen/kitchen.js';
import { guess } from '../modules/inventory/guess.js';
import { picHtml } from './pic.js';

export const hm = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// Ключ дня (toDateString) -> «Today» / «Yesterday» / «Tue 15 Dec»
export const dayLabel = k => {
  const today = new Date().toDateString(), yest = new Date(Date.now() - 864e5).toDateString();
  return k === today ? 'Today' : k === yest ? 'Yesterday' : new Date(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

const severalPeople = () => Object.keys(state.ws?.members || {}).length > 1;
const stockKind = e => (e.k === 'count' ? 'stock count' : e.d > 0 ? 'arrived' : e.machine ? 'to ' + machineName(e.machine) : 'to machine');
// Товар для фото: сам товар склада или продукт кухни; удалённый — значок по названию
const itemOf = (e, kitchen) => (kitchen ? state.kitchen.items : state.items)[e.item] || { icon: guess(e.name || '').icon };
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
  // Класс pos/neg, а не in/out: .in — это стиль поля ввода, из-за него «+» был в рамке (итерация 39)
  return `<div class="ev">${picHtml(itemOf(e, kitchen))}`
    + `<span class="ev-m"><span class="ev-nm">${esc(e.name)}</span><span class="sub">${parts.map(esc).join(' · ')}</span></span>`
    + `<span class="ev-r"><b class="d ${e.d > 0 ? 'pos' : e.d < 0 ? 'neg' : ''}">${sign}${Math.abs(e.d)}</b>`
    + `<span class="tm">${esc(time ?? span)}</span></span></div>`;
}
