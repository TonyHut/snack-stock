// Модуль истории: собирает события всех месяцев и группирует по дням.
// logs — чью историю: склада (по умолчанию) или кухни (state.kitchen.logs).
import { state } from '../../core/state.js';

export function recentEventsByDay(limit = 400, logs = state.logs) {
  const all = Object.values(logs).flat().sort((a, b) => b.t - a.t).slice(0, limit);
  const days = {};
  for (const e of all) { const k = new Date(e.t).toDateString(); (days[k] = days[k] || []).push(e); }
  return days; // { 'Mon Dec 14 2026': [события], ... } в порядке от новых к старым
}
