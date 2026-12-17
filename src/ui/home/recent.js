// Блок «Recent changes»: 5 последних изменений склада и кухни (подряд идущие — одной строкой) и вход во всю историю
import { state } from '../../core/state.js';
import { latestChanges } from '../../modules/history/group.js';
import { evRow, dayLabel } from '../ev-row.js';
import { blockCard, hint } from './block.js';

// Сегодня — время (как в истории), вчера — «Yesterday», раньше — дата
const when = e => {
  const d = dayLabel(new Date(e.t).toDateString());
  return d === 'Today' ? undefined : d === 'Yesterday' ? d : new Date(e.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const recent = {
  id: 'recent',
  render() {
    const list = latestChanges(state.logs, state.kitchen.logs, 5);
    const body = list.length ? `<div class="evs">${list.map(e => evRow(e, { time: when(e) })).join('')}</div>` : hint('No changes yet. Every + and − shows up here.');
    return blockCard('recent', 'Recent changes', body + '<button class="btn ghost wide hb-more" data-v="hist">All history</button>');
  },
};
