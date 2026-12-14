// Картинка товара: фото (если есть) или эмодзи.
import { esc } from '../core/utils.js';

export const picHtml = it =>
  `<div class="pic${it.cut && it.photo ? ' cut' : ''}">${it.photo && String(it.photo).startsWith('data:image/')
    ? `<img src="${esc(it.photo)}" alt="">`
    : esc(it.icon || '📦')}</div>`;
