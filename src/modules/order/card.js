// Фотокарточка товара для заказа: фото + название + «× N» на одной картинке (PNG/JPEG).
// Рисуем на canvas в памяти — на страницу он не попадает, поэтому это модуль, а не UI.
import { cv } from '../../core/image.js';

const W = 600, H = 760, PH = 560; // размер карточки и высота области фото
const FONT = 'Archivo, system-ui, -apple-system, sans-serif';

// Картинка из data URL (фото товара хранится так)
const imgFrom = src => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = rej;
  img.src = src;
});

// Разбить название на строки, чтобы влезло в ширину (не больше max строк, лишнее — «…»)
function wrap(ctx, text, width, max) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (ctx.measureText(next).width <= width || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > max) {
    lines.length = max;
    let last = lines[max - 1];
    while (last && ctx.measureText(last + '…').width > width) last = last.slice(0, -1);
    lines[max - 1] = last + '…';
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Рисует карточку и возвращает canvas
export async function drawCard(it, n) {
  const c = cv(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Фото: вырезанное (без фона) — целиком, обычное — заполняет область
  let img = null;
  if (it.photo && String(it.photo).startsWith('data:image/')) img = await imgFrom(it.photo).catch(() => null);
  if (img) {
    const pad = it.cut ? 30 : 0;
    const bw = W - pad * 2, bh = PH - pad * 2;
    const k = it.cut ? Math.min(bw / img.width, bh / img.height) : Math.max(bw / img.width, bh / img.height);
    const w = img.width * k, h = img.height * k;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, PH); ctx.clip();
    ctx.drawImage(img, (W - w) / 2, (PH - h) / 2, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = '#f1f2d6';
    ctx.fillRect(0, 0, W, PH);
    ctx.font = `220px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.icon || '📦', W / 2, PH / 2);
  }

  // «× N» — жёлтая плашка в углу фото
  const badge = '× ' + n;
  ctx.font = `800 64px ${FONT}`;
  const bw = ctx.measureText(badge).width + 44;
  ctx.fillStyle = '#F2F098';
  roundRect(ctx, W - bw - 20, 20, bw, 92, 24);
  ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#1e2a16'; ctx.stroke();
  ctx.fillStyle = '#1e2a16';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(badge, W - bw / 2 - 20, 68);

  // Название внизу
  ctx.fillStyle = '#1e2a16';
  ctx.fillRect(0, PH, W, H - PH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 52px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const lines = wrap(ctx, it.name, W - 60, 3);
  const lh = 60, top = PH + (H - PH - lines.length * lh) / 2 + 46;
  lines.forEach((l, i) => ctx.fillText(l, 30, top + i * lh));
  return c;
}

// canvas → Blob. toBlob работает через callback, а мы заворачиваем его в Promise, чтобы писать await.
export const toBlob = (c, type = 'image/jpeg', q = 0.88) =>
  new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), type, q));

// Имя файла из названия товара: «Snickers 50g» → «snickers-50g.jpg»
export const cardFileName = (it, i) =>
  `${String(i + 1).padStart(2, '0')}-${String(it.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'item'}.jpg`;

// Все карточки заказа как файлы — их можно отдать в «Поделиться»
export async function cardFiles(lines) {
  const files = [];
  for (const [i, { it, n }] of lines.entries()) {
    const blob = await toBlob(await drawCard(it, n));
    files.push(new File([blob], cardFileName(it, i), { type: 'image/jpeg' }));
  }
  return files;
}
