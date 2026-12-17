// Общие кусочки блоков Главной (итерация 38). Блок — это объект { id, render() }: render отдаёт HTML-строку,
// пустая строка — блока не видно. Новый блок = новый файл рядом + одна строка в blocks.js.
import { esc } from '../../core/utils.js';
import { picHtml } from '../pic.js';

// Карточка блока: заголовок, необязательная пояснялка и содержимое
export const blockCard = (id, title, body, note = '') =>
  `<section class="card hb" data-block="${esc(id)}"><h3 class="hb-t">${esc(title)}</h3>`
  + `${note ? `<p class="hb-n">${esc(note)}</p>` : ''}${body}</section>`;

// Строка товара склада: фото, название, подпись (готовый HTML), справа — главное число (готовый HTML).
// Тап открывает шторку товара (как тап по карточке на складе).
export const itemRow = (it, subHtml, rightHtml, cls = '') =>
  `<button class="hr${cls ? ' ' + cls : ''}" data-open="${esc(it.id)}">${picHtml(it)}`
  + `<span class="hr-m"><span class="hr-nm">${esc(it.name)}</span><span class="sub">${subHtml}</span></span>`
  + `<span class="hr-r">${rightHtml}</span></button>`;

// Подсказка вместо содержимого, пока данных мало
export const hint = text => `<p class="hb-n hb-empty">${esc(text)}</p>`;
