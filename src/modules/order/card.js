// Фото для заказа: коллаж до 4 карточек товаров (фото + название + «× N») на одной картинке JPEG.
// Рисуем на canvas в памяти — на страницу он не попадает, поэтому это модуль, а не UI.
import { cv } from '../../core/image.js';
import { hasPhoto } from '../../core/utils.js';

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

// Рисует одну карточку товара в прямоугольнике x, y, ширина w (высота — по пропорции W:H)
async function drawCell(ctx, it, n, x, y, w) {
  const s = w / W; // масштаб: вся геометрия ниже — в «единицах» карточки 600×760
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Фото: вырезанное (без фона) — целиком, обычное — заполняет область
  let img = null;
  if (hasPhoto(it)) img = await imgFrom(it.photo).catch(() => null);
  if (img) {
    const pad = it.cut ? 30 : 0;
    const bw = W - pad * 2, bh = PH - pad * 2;
    const k = it.cut ? Math.min(bw / img.width, bh / img.height) : Math.max(bw / img.width, bh / img.height);
    const w2 = img.width * k, h2 = img.height * k;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, PH); ctx.clip();
    ctx.drawImage(img, (W - w2) / 2, (PH - h2) / 2, w2, h2);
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
  ctx.restore();
}

// Где стоят карточки на коллаже: 1 — одна крупная, 2 — рядом, 3–4 — сетка 2×2 (третья по центру снизу).
// Возвращает размер холста и [x, y] для каждой карточки; ширина карточки — cw.
const GAP = 14;
export function collageLayout(count) {
  if (count === 1) return { w: 900, h: 900 * H / W, cw: 900, at: [[0, 0]] };
  const cw = W, ch = H, rows = count <= 2 ? 1 : 2;
  const w = cw * 2 + GAP * 3, h = ch * rows + GAP * (rows + 1);
  const at = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / 2), inRow = Math.min(2, count - r * 2);
    const x0 = (w - (inRow * cw + (inRow - 1) * GAP)) / 2; // неполный ряд — по центру
    at.push([x0 + (i % 2) * (cw + GAP), GAP + r * (ch + GAP)]);
  }
  return { w, h, cw, at };
}

// Рисует коллаж из строк заказа [{ it, n }] (до 4 штук) и возвращает canvas
export async function drawCollage(group) {
  const L = collageLayout(group.length);
  const c = cv(L.w, L.h), ctx = c.getContext('2d');
  ctx.fillStyle = '#e4e4cf';
  ctx.fillRect(0, 0, L.w, L.h);
  for (const [i, { it, n }] of group.entries()) await drawCell(ctx, it, n, L.at[i][0], L.at[i][1], L.cw);
  return c;
}

// canvas → Blob. toBlob работает через callback, а мы заворачиваем его в Promise, чтобы писать await.
export const toBlob = (c, type = 'image/jpeg', q = 0.88) =>
  new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), type, q));

// Имя файла: «list-1-of-3.jpg»
export const collageFileName = (i, total) => `list-${i + 1}-of-${total}.jpg`;

// Все коллажи заказа как файлы — их можно отдать в «Поделиться». groups — из photoGroups()
export async function collageFiles(groups) {
  const files = [];
  for (const [i, g] of groups.entries()) {
    const blob = await toBlob(await drawCollage(g));
    files.push(new File([blob], collageFileName(i, groups.length), { type: 'image/jpeg' }));
  }
  return files;
}
