// Сколько места занимают данные на телефоне (итерация 41). Только числа, без DOM и без браузерных API:
// размер считаем по JSON — символов примерно столько же, сколько байт (фото хранятся как base64, это латиница).
export const sizeOf = x => JSON.stringify(x ?? {}).length;

// Склад и кухня: всего и отдельно фото (их обычно больше всего) и история
export function usageOf({ items = {}, logs = {}, kitchen = {} }) {
  const part = (its = {}, lg = {}, extra = {}) => {
    const photos = Object.values(its).reduce((s, it) => s + (it && it.photo ? it.photo.length : 0), 0);
    const history = sizeOf(lg);
    return { photos, history, total: sizeOf(its) + history + sizeOf(extra) };
  };
  const stock = part(items, logs), kit = part(kitchen.items, kitchen.logs, kitchen.fridges);
  return { stock, kitchen: kit, total: stock.total + kit.total };
}

// 1234567 -> '1.2 MB', 45000 -> '44 KB', 300 -> '<1 KB', 0 -> '0 KB', 12 ГБ -> '12.0 GB'
export const human = n => n >= 1073741824 ? (n / 1073741824).toFixed(1) + ' GB'
  : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB'
  : n >= 512 ? Math.round(n / 1024) + ' KB' : n > 0 ? '<1 KB' : '0 KB';

// Лимит localStorage — около 5 МБ на сайт (MDN). Дальше запись в него не проходит.
export const BOX_LIMIT = 5 * 1048576;
