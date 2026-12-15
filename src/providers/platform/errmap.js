// Скачать таблицу «сжатый код -> файл:строка» (dist/errmap.json, делает scripts/build.mjs).
// Качаем только когда случилась ошибка, и один раз. Нет файла / другая версия -> null (тогда места просто не будет).
import { CURRENT_VERSION } from './updates.js';

let p = null;
export function loadErrMap() {
  if (!p) p = fetch(new URL('errmap.json', location.href))
    .then(r => r.ok ? r.json() : null)
    .then(t => t && t.ver === CURRENT_VERSION ? t : null)
    .catch(() => null);
  return p;
}
