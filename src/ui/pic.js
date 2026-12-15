// Картинка товара: фото (если есть) или эмодзи.
import { esc, hasPhoto } from '../core/utils.js';

export const picHtml = it =>
  `<div class="pic${it.cut && it.photo ? ' cut' : ''}">${hasPhoto(it)
    ? `<img src="${esc(it.photo)}" alt="">`
    : esc(it.icon || '📦')}</div>`;
