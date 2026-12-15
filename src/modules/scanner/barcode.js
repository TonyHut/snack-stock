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

// Возвращает цифры штрихкода или '' если не нашёл
export async function scanCode(file) {
  try {
    const Z = await loadZx();
    const img = await loadImg(file);
    const W = img.naturalWidth, H = img.naturalHeight;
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
      if (hit) return hit.text.trim();
    }
    return '';
  } catch (e) { report(e, { code: 'ERR-SCAN-01', quiet: true }); return ''; } // quiet: на экране и так «не нашли»
}
