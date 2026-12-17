// Блок «Runs out soon»: на сколько дней хватит остатка при нынешнем темпе (расчёт — modules/home/stats.js)
import { esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { forecast } from '../../modules/home/stats.js';
import { blockCard, itemRow, hint } from './block.js';

const SHOW = 5, SOON = 3; // 3 дня и меньше — красным
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const left = r => r.item.qty === 0 ? 'Out now' : r.daysLeft < 1 ? 'Today' : `~${plural(Math.round(r.daysLeft), 'day')}`;
const pace = p => (p >= 1 ? Math.round(p) : p.toFixed(1));

export const forecastBlock = {
  id: 'forecast',
  render() {
    const { rows, span } = forecast(state.items, state.logs);
    if (!rows.length) return blockCard('forecast', 'Runs out soon', hint('Shows up after a few days of “Take to machine”: the app learns how fast each item goes.'));
    const body = rows.slice(0, SHOW).map(r => itemRow(r.item, `${esc(r.item.qty)} left · ~${pace(r.perDay)} a day`,
      `<b>${left(r)}</b>`, r.daysLeft <= SOON ? 'soon' : '')).join('');
    return blockCard('forecast', 'Runs out soon', body, `At your pace over the last ${plural(span, 'day')}.`);
  },
};
