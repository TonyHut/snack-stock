// Итерация 38: история без «−1 −1 −1». Подряд идущие изменения одного товара (одного вида, одним человеком,
// в один автомат или холодильник, с перерывами не больше 30 минут) складываются в одну строку: «−5 · ×5».
// Без HTML: рисуют src/ui/views/history.js и блок Главной src/ui/home/recent.js.

export const GROUP_GAP = 30 * 60e3; // 30 минут

const who = e => (e.by ? e.by.uid || e.by.name || '' : '');
const keyOf = e => [e.src || '', e.item, e.k, e.machine || '', e.fridge || '', who(e)].join('|');

// events — от новых к старым (как отдаёт recentEventsByDay). Группы — в том же порядке.
// Группа = последнее событие { ...e } + d: сумма, n: сколько изменений, from: время самого раннего.
// after у группы — остаток после последнего изменения (как и было в последнем событии).
export function groupEvents(events, gap = GROUP_GAP) {
  const groups = [];
  const open = new Map(); // ключ «товар|вид|автомат|…» -> группа, которую сейчас собираем
  for (const e of events) {
    const k = keyOf(e), g = open.get(k);
    if (g && g.from - e.t <= gap) { g.d += e.d; g.n += 1; g.from = e.t; continue; }
    const fresh = { ...e, n: 1, from: e.t };
    groups.push(fresh);
    open.set(k, fresh);
  }
  return groups;
}

// Последние изменения склада и кухни вместе (для Главной): n групп, у каждой src: 'stock' | 'kitchen'
export function latestChanges(stockLogs, kitchenLogs, n = 5, limit = 300) {
  const tag = (logs, src) => Object.values(logs || {}).flat().map(e => ({ ...e, src }));
  const all = [...tag(stockLogs, 'stock'), ...tag(kitchenLogs, 'kitchen')].sort((a, b) => b.t - a.t).slice(0, limit);
  return groupEvents(all).slice(0, n);
}
