// Блок «Top this week»: что больше всего ушло в автомат за 7 дней и как было неделей раньше
import { state } from '../../core/state.js';
import { topSellers } from '../../modules/home/stats.js';
import { blockCard, itemRow, hint } from './block.js';

const trend = t => t.trend === 'new' ? 'none the week before'
  : `<span class="tr ${t.trend}">${{ up: '↑', down: '↓', same: '=' }[t.trend]}</span> ${t.prev} the week before`;

export const top = {
  id: 'top',
  render() {
    const list = topSellers(state.items, state.logs);
    const body = list.length
      ? list.map((t, i) => itemRow(t.item, trend(t), `<b>${t.pcs}</b><small>pcs</small>`, i === 0 ? 'first' : '')).join('')
      : hint('Shows what goes to the machine most this week.');
    return blockCard('top', 'Top this week', body);
  },
};
