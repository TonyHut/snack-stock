// Модуль заказа: из списка товаров делает текст закупки и ссылку WhatsApp.
import { LOW_STOCK } from '../../core/config.js';
import { pad } from '../../core/utils.js';
import { isLow } from '../inventory/inventory.js';

// Что предложить по умолчанию: отмечено, если мало; количество — до двойного минимума
export const defaultLine = it => ({ on: isLow(it), n: Math.max(1, LOW_STOCK * 2 - it.qty) });

export function orderText(items, ord, date = new Date()) {
  const lines = items.filter(it => ord[it.id] && ord[it.id].on).map(it => `• ${it.name} × ${ord[it.id].n}`);
  const text = lines.length
    ? `Shopping list ${pad(date.getDate())}.${pad(date.getMonth() + 1)}:\n${lines.join('\n')}`
    : 'Nothing ticked yet.';
  return { text, count: lines.length };
}

export const whatsappUrl = text => 'https://wa.me/?text=' + encodeURIComponent(text);
