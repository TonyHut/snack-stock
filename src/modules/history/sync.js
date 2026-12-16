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

// --- Итерация 31: вся история на телефоне, из облака — только новое ---
// at — время сервера, когда событие попало в облако. Телефон помнит самое позднее at, что уже видел («метка»),
// и в следующий раз спрашивает только события с at >= метка − запас. Запас покрывает Undo (15 минут) и часы телефонов.
export const CATCHUP_MARGIN = 60 * 60 * 1000;

// Самое позднее at среди событий (или prev, если новее)
export const newestAt = (events, prev = 0) => Object.values(events).reduce((m, e) => Math.max(m, e.at || 0), prev);

// at нужно только для метки — в историю телефона его не кладём (формат истории не меняется)
export const withoutAt = events => Object.fromEntries(Object.entries(events).map(([id, { at, ...e }]) => [id, e]));

// Добавить из облака события, которых ещё нет на телефоне (по id). Ничего не удаляет. null — добавлять нечего.
export function addMissing(logs, events) {
  const add = missingEntries(logs, { all: Object.values(withoutAt(events)) });
  return add.length ? addEntries(logs, add) : null;
}
