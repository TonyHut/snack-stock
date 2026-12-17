// Блок «Last 7 days»: три числа — сколько ушло в автомат, сколько привезли, сколько было заходов к автомату
import { state } from '../../core/state.js';
import { weekNumbers } from '../../modules/home/stats.js';
import { blockCard } from './block.js';

const tile = (n, label) => `<div class="tile"><b>${n}</b><span>${label}</span></div>`;

export const week = {
  id: 'week',
  render() {
    if (!Object.keys(state.logs).length) return ''; // истории ещё нет — нечего считать
    const w = weekNumbers(state.logs);
    return blockCard('week', 'Last 7 days',
      `<div class="tiles">${tile(w.out, 'to machine')}${tile(w.arrived, 'arrived')}${tile(w.trips, w.trips === 1 ? 'trip' : 'trips')}</div>`);
  },
};
