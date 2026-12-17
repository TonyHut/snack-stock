// Итерация 38: цифры для Главной — только расчёты по товарам и истории, без HTML.
// «Продано» здесь = ушло в автомат (событие k: 'out'): настоящих продаж приложение пока не знает.
// Когда появятся продажи из облака автомата, поменяется только этот файл.

export const DAY = 864e5;
export const FORECAST_DAYS = 14; // прогноз считаем по последним 2 неделям
export const IDLE_DAYS = 30;     // «без движения» = 30+ дней ничего не уходило в автомат
export const TOP_N = 5;
export const TRIP_GAP = 60 * 60e3; // списания, между которыми меньше часа, — один заход к автомату

const allEvents = logs => Object.values(logs || {}).flat();
const isOut = e => e.k === 'out' && e.d < 0;

// Сколько штук каждого товара ушло в автомат за время (from, to]. Map: id товара -> штук
export function outByItem(logs, from, to) {
  const m = new Map();
  for (const e of allEvents(logs)) if (isOut(e) && e.t > from && e.t <= to) m.set(e.item, (m.get(e.item) || 0) - e.d);
  return m;
}

// На сколько дней хватит. Скорость = штук в день за последние 14 дней
// (если история короче — за сколько есть, но не меньше одного дня). Сначала то, что кончится раньше.
export function forecast(items, logs, now = Date.now(), days = FORECAST_DAYS) {
  const outs = allEvents(logs).filter(isOut);
  if (!outs.length) return { rows: [], span: 0 };
  const first = outs.reduce((m, e) => Math.min(m, e.t), now);
  const span = Math.min(days, Math.max(1, (now - first) / DAY));
  const rows = [...outByItem(logs, now - days * DAY, now)]
    .filter(([id]) => items[id])
    .map(([id, pcs]) => {
      const item = items[id], perDay = pcs / span;
      return { item, perDay, daysLeft: item.qty / perDay };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft || b.perDay - a.perDay);
  return { rows, span: Math.round(span) };
}

// Хиты недели: больше всего ушло в автомат за 7 дней + сравнение с прошлой неделей
export function topSellers(items, logs, now = Date.now(), n = TOP_N) {
  const week = outByItem(logs, now - 7 * DAY, now), before = outByItem(logs, now - 14 * DAY, now - 7 * DAY);
  return [...week]
    .filter(([id]) => items[id])
    .map(([id, pcs]) => {
      const prev = before.get(id) || 0;
      const trend = !prev ? 'new' : pcs > prev ? 'up' : pcs < prev ? 'down' : 'same';
      return { item: items[id], pcs, prev, trend };
    })
    .sort((a, b) => b.pcs - a.pcs || a.item.name.localeCompare(b.item.name))
    .slice(0, n);
}

// Неделя в цифрах: сколько штук ушло в автомат, сколько привезли и сколько было заходов к автомату
export function weekNumbers(logs, now = Date.now()) {
  const from = now - 7 * DAY;
  let out = 0, arrived = 0;
  const times = [];
  for (const e of allEvents(logs)) {
    if (e.t <= from || e.t > now) continue;
    if (isOut(e)) { out -= e.d; times.push(e.t); } else if (e.k === 'in' && e.d > 0) arrived += e.d;
  }
  times.sort((a, b) => a - b);
  const trips = times.filter((t, i) => i === 0 || t - times[i - 1] > TRIP_GAP).length;
  return { out, arrived, trips };
}

// Лежит без движения: есть на складе, но 30+ дней ничего не уходило в автомат.
// Считаем, только если история уже длиннее 30 дней (иначе мы просто не знаем), и не трогаем товары моложе 30 дней.
export function idleItems(items, logs, now = Date.now(), days = IDLE_DAYS) {
  const from = now - days * DAY, events = allEvents(logs);
  const oldest = events.reduce((m, e) => Math.min(m, e.t), now);
  if (oldest > from) return [];
  const moved = new Set(events.filter(e => isOut(e) && e.t > from).map(e => e.item));
  return Object.values(items)
    .filter(it => it.qty > 0 && !moved.has(it.id) && (it.created || 0) <= from)
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}
