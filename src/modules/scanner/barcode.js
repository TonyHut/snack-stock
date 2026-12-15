// Модуль сканера: читает штрихкод с фотографии через библиотеку zxing (WASM).
// Библиотека тяжёлая, поэтому грузится только при первом сканировании.
import { report } from '../../core/errors.js';
import { ASSETS } from '../../core/config.js';
import { cv, loadImg, loadScript } from '../../core/image.js';

let zxP = null;
function loadZx() {
  if (zxP) return zxP;
  const base = new URL(ASSETS.zx, location.href).href;
  zxP = loadScript(base + 'zxing-reader.js').then(() =>
    ZXingWASM.prepareZXingModule({
      overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? base + 'zxing_reader.wasm' : pre + p },
      fireImmediately: true,
    }).then(() => ZXingWASM));
  zxP.catch(() => { zxP = null; }); // при ошибке можно попробовать ещё раз
  return zxP;
}

const FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'ITF', 'DataBar', 'DataBarExpanded'];

// Попытки по очереди: разный размер (m), обрезка центра (crop), фильтры, бинаризатор.
// Первая удачная — ответ. Порядок подобран от быстрых к медленным.
const PASSES = [
  { m: 1600 }, { m: 1600, crop: .6 }, { m: 2800 }, { m: 1600, bin: 'GlobalHistogram' }, { m: 2200, crop: .45 },
  { m: 1600, f: 'grayscale(1) contrast(1.8)' }, { m: 1200, crop: .6, f: 'grayscale(1) contrast(2.2) brightness(1.1)' },
  { m: 4000, crop: .5 }, { m: 4000, crop: .3 }, { m: 1600, lines: 1 }, { m: 2400, crop: .6, lines: 1, bin: 'GlobalHistogram' },
  { m: 4000, crop: .4, lines: 1, f: 'grayscale(1) contrast(1.8)' }, { m: 1000, denoise: true, lines: 1 },
];

// Прочитать штрихкод с фото. Возвращает { code, why }:
//   code — цифры или '' (не вышло); why — на каком шаге не вышло: 'lib' | 'image' | 'read' | 'none' (или '' если всё ок).
// Каждая неудача пишется в журнал ошибок (тихо, без попапа: экран сам скажет «не распознано»),
// чтобы потом было видно, почему у человека не сканировалось.
export async function readBarcode(file) {
  const t0 = Date.now();
  let W = 0, H = 0, Z, img;
  const info = () => `photo ${file.type || '?'} ${Math.round(file.size / 1024)} KB` + (W ? `, ${W}x${H}` : '') + `, ${((Date.now() - t0) / 1000).toFixed(1)} s`;
  try { Z = await loadZx(); }
  catch (e) { report(e instanceof Error ? e : new Error('Barcode reader (zxing) did not load: ' + (navigator.onLine ? 'online' : 'offline')), { code: 'ERR-SCAN-02', quiet: true }); return { code: '', why: 'lib' }; }
  try { img = await loadImg(file); W = img.naturalWidth; H = img.naturalHeight; }
  catch (e) { report(new Error('Image did not open: ' + info()), { code: 'ERR-SCAN-03', quiet: true }); return { code: '', why: 'image' }; }
  try {
    for (const P of PASSES) {
      const cw = W * (P.crop || 1), ch = H * (P.crop || 1), sx = (W - cw) / 2, sy = (H - ch) / 2, k = Math.min(1, P.m / Math.max(cw, ch));
      const c = cv(Math.max(1, Math.round(cw * k)), Math.max(1, Math.round(ch * k))), x = c.getContext('2d');
      if (P.f) x.filter = P.f;
      x.drawImage(img, sx, sy, cw, ch, 0, 0, c.width, c.height);
      const r = await Z.readBarcodes(x.getImageData(0, 0, c.width, c.height), {
        tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, tryDenoise: !!P.denoise,
        binarizer: P.bin || 'LocalAverage', minLineCount: P.lines || 2, maxNumberOfSymbols: 1, formats: FORMATS,
      });
      const hit = (r || []).find(b => b.isValid && b.text);
      if (hit) return { code: hit.text.trim(), why: '' };
    }
  } catch (e) {
    if (e && e.message) e.message += ' (' + info() + ')';
    report(e, { code: 'ERR-SCAN-01', quiet: true });
    return { code: '', why: 'read' };
  }
  report(new Error('No barcode found: ' + info()), { code: 'ERR-SCAN-04', quiet: true });
  return { code: '', why: 'none' };
}

// Короткий вариант для мест, где причина не нужна: только цифры или ''.
export const scanCode = async file => (await readBarcode(file)).code;

// Причина неудачи простыми словами (для экрана)
export const WHY_TEXT = {
  lib: 'The barcode reader did not load. Check the internet and try again.',
  image: 'This photo could not be opened. Take a new photo with the camera.',
  read: 'The barcode reader failed on this photo. Try another photo.',
  none: 'No barcode found on the photo. Fill the frame with the barcode, hold the phone straight, avoid shine.',
};
