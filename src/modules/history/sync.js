// Синхронизация истории с облаком (итерация 24): чистые функции, без облака и без DOM — их легко проверить тестами.
// На телефоне история хранится по месяцам: logs['YYYY-MM'] = [события]. В облаке — каждое событие отдельно.
import { monthKey } from '../../core/utils.js';

const DAY = 24 * 60 * 60 * 1000;
// С какого момента слушаем историю в облаке: последние days дней (старше — остаётся то, что уже есть на телефоне)
export const historySince = (days, now = Date.now()) => now - days * DAY;

// Собрать историю телефона из облачных событий.
// logs — что есть на телефоне; events — { id: событие } из облака за период с since.
// Всё, что новее since, берём из облака (там правда: и чужие события, и отменённые Undo).
// Всё, что старше since, оставляем с телефона — облако мы за этот период не спрашивали.
export function mergeEvents(logs, events, since) {
  const out = {};
  for (const [mk, list] of Object.entries(logs)) {
    const old = list.filter(e => e.t < since);
    if (old.length) out[mk] = old;
  }
  for (const e of Object.values(events)) {
    if (e.t < since) continue;
    const mk = monthKey(e.t);
    (out[mk] = out[mk] || []).push(e);
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.t - b.t);
  return out;
}

// Каких событий из старой облачной истории (по месяцам) ещё нет на телефоне. Сравниваем по id.
export function missingEntries(logs, legacy) {
  const have = new Set(Object.values(logs).flat().map(e => e.id));
  return Object.values(legacy).flat().filter(e => e && e.id && !have.has(e.id));
}

// Добавить события в историю телефона (по месяцам, по времени). Возвращает новый объект, старый не меняет.
export function addEntries(logs, entries) {
  const out = Object.fromEntries(Object.entries(logs).map(([mk, list]) => [mk, list.slice()]));
  for (const e of entries) { const mk = monthKey(e.t); (out[mk] = out[mk] || []).push(e); }
  for (const list of Object.values(out)) list.sort((a, b) => a.t - b.t);
  return out;
}
