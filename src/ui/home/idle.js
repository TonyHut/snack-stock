// Блок «Not moving»: есть на складе, но 30+ дней ничего не уходило в автомат. Нет таких — блока не видно.
import { esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { idleItems, IDLE_DAYS } from '../../modules/home/stats.js';
import { blockCard, itemRow } from './block.js';

const SHOW = 5;

export const idle = {
  id: 'idle',
  render() {
    const list = idleItems(state.items, state.logs);
    if (!list.length) return '';
    const more = list.length > SHOW ? `<p class="hb-n">And ${list.length - SHOW} more.</p>` : '';
    return blockCard('idle', 'Not moving', list.slice(0, SHOW).map(it => itemRow(it, 'in stock', `<b>${esc(it.qty)}</b>`)).join('') + more,
      `In stock, but nothing went to the machine for ${IDLE_DAYS}+ days. Maybe it does not sell?`);
  },
};
