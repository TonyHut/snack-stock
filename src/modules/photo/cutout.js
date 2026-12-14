// Модуль фото: убирает фон с фотографии товара нейросетью u2netp (onnxruntime, WASM).
// Всё считается на телефоне, фото никуда не отправляется. Модель ~20 МБ, грузится один раз.
import { ASSETS } from '../../core/config.js';
import { cv, loadImg, loadScript } from '../../core/image.js';

let ortP = null, ortReady = false;
export const isCutoutReady = () => ortReady;

function loadOrt() {
  if (ortP) return ortP;
  const base = new URL(ASSETS.ort, location.href).href;
  ortP = loadScript(base + 'ort.wasm.min.js').then(() => {
    ort.env.wasm.wasmPaths = base;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    return fetch(base + 'u2netp.b64.txt');
  }).then(r => { if (!r.ok) throw new Error('model ' + r.status); return r.text(); })
    .then(t => {
      const bin = atob(t.trim()), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return ort.InferenceSession.create(u, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    }).then(s => { ortReady = true; return s; });
  ortP.catch(() => { ortP = null; });
  return ortP;
}

// Возвращает PNG (data URL) 192×192 с вырезанным товаром.
// Бросает { weak: true }, если товар на фото не нашёлся.
export async function cutout(file) {
  const sess = await loadOrt();
  const img = await loadImg(file);
  const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
  const work = cv(W, H), wx = work.getContext('2d');
  wx.drawImage(img, 0, 0, W, H);

  // 1) Готовим вход сети: 320×320, нормализация как при обучении модели
  const S = 320, inp = cv(S, S), ix = inp.getContext('2d');
  ix.drawImage(img, 0, 0, S, S);
  const px = ix.getImageData(0, 0, S, S).data, N = S * S, f = new Float32Array(3 * N), mean = [.485, .456, .406], sd = [.229, .224, .225];
  let mx = 0;
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) mx = Math.max(mx, px[i * 4 + c]);
  mx = mx || 1;
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) f[c * N + i] = (px[i * 4 + c] / mx - mean[c]) / sd[c];

  // 2) Сеть выдаёт маску «где товар»
  const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, S, S]) });
  const m = out[sess.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < N; i++) { lo = Math.min(lo, m[i]); hi = Math.max(hi, m[i]); }
  const mc = cv(S, S), mxx = mc.getContext('2d'), md = mxx.createImageData(S, S);
  for (let i = 0; i < N; i++) { const v = (m[i] - lo) / ((hi - lo) || 1); md.data[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (v - .12) / .76))); }

  // 3) Накладываем маску на фото
  mxx.putImageData(md, 0, 0);
  wx.globalCompositeOperation = 'destination-in';
  wx.drawImage(mc, 0, 0, W, H);
  wx.globalCompositeOperation = 'source-over';

  // 4) Находим рамку товара; если товара слишком мало/много — считаем, что не нашли
  const a = wx.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, cnt = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 110) {
    cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const cov = cnt / (W * H);
  if (x1 < 0 || cov < .03 || cov > .93) throw { weak: true };

  // 5) Центрируем в квадрат 192×192 с мягкой тенью
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, T = 192, box = T * .78, sc = Math.min(box / bw, box / bh), dw = bw * sc, dh = bh * sc;
  const o = cv(T, T), ox = o.getContext('2d');
  ox.imageSmoothingQuality = 'high';
  ox.shadowColor = 'rgba(30,42,22,.28)'; ox.shadowBlur = 10; ox.shadowOffsetY = 5;
  ox.drawImage(work, x0, y0, bw, bh, (T - dw) / 2, (T - dh) / 2 - 3, dw, dh);
  return o.toDataURL('image/png');
}
