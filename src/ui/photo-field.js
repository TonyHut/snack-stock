// Поле «фото товара» для шторок: снимок → уменьшить → убрать фон, переключатель Clean / Original.
// Общее для склада (sheets/item.js) и кухни (sheets/kitchen-item.js). it.photo / it.cut меняются прямо в объекте it.
import { report } from '../core/errors.js';
import { $, esc } from '../core/utils.js';
import { shrink } from '../modules/photo/shrink.js';
import { cutout, isCutoutReady } from '../modules/photo/cutout.js';
import { toast } from './toast.js';

// p — префикс id элементов (как у counterHtml), чтобы на одной шторке не было конфликтов
export const photoFieldHtml = (p, it) => `<div class="photo"><label class="slot pic" id="${p}Pic"><input type="file" accept="image/*" id="${p}File" class="hide"></label>
    <div style="flex:1"><div class="ptog hide" id="${p}Tog"><button data-pv="cut">Clean</button><button data-pv="orig">Original</button></div>
    <div class="pstat" id="${p}Stat">${it.photo ? 'Tap the photo to retake it.' : 'Tap to photograph the front of the product. The background is removed for you.'}</div></div></div>`;

// Оживляет поле. setStatus(текст) — куда писать ход обработки.
// Возвращает { usePhoto(file), touched() } — touched: человек уже выбрал фото сам (не затирать его фото из справочника).
export function wirePhotoField(p, it, setStatus) {
  const fileIn = $(p + 'File');
  const pic = () => {
    const el = $(p + 'Pic');
    el.classList.toggle('cut', !!(it.photo && it.cut));
    el.classList.toggle('none', !it.photo);
    el.innerHTML = it.photo ? `<img src="${esc(it.photo)}" alt="">` : '<span><span class="cam">📷</span>Tap to take photo</span>';
    el.appendChild(fileIn);
  };
  pic();

  let vers = {}, job = 0;
  const setV = v => {
    if (!vers[v]) return;
    it.photo = vers[v]; it.cut = v === 'cut';
    $(p + 'Tog').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pv === v));
    pic();
  };
  $(p + 'Tog').onclick = e => { const b = e.target.closest('[data-pv]'); if (b) setV(b.dataset.pv); };

  // Обработка фото: уменьшить, показать, убрать фон. Общая для фото с камеры и из справочника.
  const usePhoto = async f => {
    const my = ++job; // если сделали новое фото, пока старое обрабатывалось, — старое игнорируем
    vers = {};
    $(p + 'Tog').classList.add('hide');
    try { vers.orig = await shrink(f); setV('orig'); } catch (err) { toast('Could not read that photo'); return; }
    setStatus(isCutoutReady() ? 'Removing background…' : 'Removing background (first time downloads about 20 MB)…');
    try {
      const c = await cutout(f);
      if (my !== job) return;
      vers.cut = c;
      $(p + 'Tog').classList.remove('hide');
      setV('cut');
      setStatus('');
    } catch (err) {
      if (my !== job) return;
      if (!(err && err.weak)) report(err, { code: 'ERR-PHOTO-01', quiet: true }); // «не нашли товар» — не ошибка
      setStatus(err && err.weak ? 'Could not find the item clearly, so the original photo is kept.' : 'Background removal is not available here, so the original photo is kept.');
    }
  };
  fileIn.onchange = e => {
    const f = e.target.files[0]; e.target.value = '';
    if (f) usePhoto(f);
  };
  return { usePhoto, touched: () => job !== 0 };
}
