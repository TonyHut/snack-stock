// Модуль заказа: из списка товаров делает текст закупки и ссылку WhatsApp.
import { ORDER_DEFAULT } from '../../core/config.js';
import { pad } from '../../core/utils.js';
import { isLow } from '../inventory/inventory.js';

// Заканчивается для заказа — то же правило, что и на складе (LOW_STOCK)
export const needsOrder = isLow;

// Что предложить по умолчанию: ничего не отмечено (выбираешь сам).
// Количество подставлено только у тех, что заканчиваются; у остальных пусто (n = 0).
export const defaultLine = it => ({ on: false, n: needsOrder(it) ? ORDER_DEFAULT : 0 });

// Сколько заказать по строке: если поле пустое — ORDER_DEFAULT
export const lineQty = line => line.n > 0 ? line.n : ORDER_DEFAULT;

// Сортировка заказа: меньше штук — выше (что кончилось или вот-вот), при равенстве — по алфавиту
export const byQtyAsc = (a, b) => (a.qty - b.qty) || a.name.localeCompare(b.name);

// Отмеченные строки в порядке списка: [{ it, n }]
export const pickedLines = (items, ord) =>
  items.filter(it => ord[it.id] && ord[it.id].on).sort(byQtyAsc).map(it => ({ it, n: lineQty(ord[it.id]) }));

export function orderText(items, ord, date = new Date()) {
  const lines = pickedLines(items, ord).map(({ it, n }) => `• ${it.name} × ${n}`);
  const text = lines.length
    ? `Shopping list ${pad(date.getDate())}.${pad(date.getMonth() + 1)}:\n${lines.join('\n')}`
    : 'Nothing ticked yet.';
  return { text, count: lines.length };
}

export const whatsappUrl = text => 'https://wa.me/?text=' + encodeURIComponent(text);
