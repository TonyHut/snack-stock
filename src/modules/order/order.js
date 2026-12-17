// Модуль заказа: из списка товаров делает текст закупки и ссылку WhatsApp.
import { ORDER_DEFAULT, CATS } from '../../core/config.js';
import { pad } from '../../core/utils.js';
import { isLow } from '../inventory/inventory.js';

// Заканчивается для заказа — то же правило, что и на складе (LOW_STOCK)
export const needsOrder = isLow;

// Что предложить по умолчанию: ничего не отмечено (выбираешь сам).
// Количество подставлено только у тех, что заканчиваются; у остальных пусто (n = 0).
export const defaultLine = it => ({ on: false, n: needsOrder(it) ? ORDER_DEFAULT : 0 });

// Сколько заказать по строке: если поле пустое — ORDER_DEFAULT
export const lineQty = line => line.n > 0 ? line.n : ORDER_DEFAULT;

// Итерация 40: кнопки −/+ у количества. Любое нажатие = «хочу это заказать»: строка отмечается;
// дошли до нуля — галочка снимается и поле пустое. Меньше нуля не бывает.
export function stepLine(line, d) {
  const n = Math.max(0, (line.n > 0 ? line.n : 0) + d);
  return { on: n > 0, n };
}

// Сортировка заказа: меньше штук — выше (что кончилось или вот-вот), при равенстве — по алфавиту
export const byQtyAsc = (a, b) => (a.qty - b.qty) || a.name.localeCompare(b.name);

// Отмеченные строки в порядке списка: [{ it, n }]
export const pickedLines = (items, ord) =>
  items.filter(it => ord[it.id] && ord[it.id].on).sort(byQtyAsc).map(it => ({ it, n: lineQty(ord[it.id]) }));

export function orderText(items, ord, date = new Date(), title = 'Shopping list') {
  const lines = pickedLines(items, ord).map(({ it, n }) => `• ${it.name} × ${n}`);
  const text = lines.length
    ? `${title} ${pad(date.getDate())}.${pad(date.getMonth() + 1)}:\n${lines.join('\n')}`
    : 'Nothing ticked yet.';
  return { text, count: lines.length };
}

export const whatsappUrl = text => 'https://wa.me/?text=' + encodeURIComponent(text);

// ── Фото-коллажи ──────────────────────────────────────────────

export const PER_PHOTO = 4; // сколько товаров на одном фото (2×2)

// «Семья» товара: тип + первое слово названия. «Red Bull 250» и «Red Bull Sugarfree» → drink|red,
// «Water still» и «Water sparkling» → drink|water. Так похожие оказываются рядом.
export const familyOf = it =>
  `${CATS.indexOf(it.cat) < 0 ? CATS.length : CATS.indexOf(it.cat)}|${(String(it.name).toLowerCase().match(/[\p{L}\p{N}]+/u) || [''])[0]}`;

// Разложить отмеченные строки по фото: похожие подряд, по PER_PHOTO на фото, остаток — на последнем.
// 7 → [4, 3], 9 → [4, 4, 1]. Внутри типа сначала большие семьи — меньше шансов, что семья разорвётся.
export function photoGroups(lines) {
  const size = {};
  for (const l of lines) size[familyOf(l.it)] = (size[familyOf(l.it)] || 0) + 1;
  const sorted = [...lines].sort((a, b) => {
    const fa = familyOf(a.it), fb = familyOf(b.it);
    return fa.split('|')[0] - fb.split('|')[0]           // тип: Snack, Drink, Other
      || size[fb] - size[fa]                              // большие семьи раньше
      || fa.localeCompare(fb)                             // одна семья — вместе
      || a.it.name.localeCompare(b.it.name);
  });
  const groups = [];
  for (let i = 0; i < sorted.length; i += PER_PHOTO) groups.push(sorted.slice(i, i + PER_PHOTO));
  return groups;
}
