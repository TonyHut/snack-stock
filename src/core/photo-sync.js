// Слушать товары и их фото из облака (две коллекции) и отдавать приложению товары уже с фото (итерация 28).
// Тут же перенос: товар в облаке с фото внутри (до итерации 28) -> фото в отдельный документ, товар без фото.
// Переносит только тот, кто может менять склад (canMigrate): у зрителя правила Firestore запись не пропустят.
import { joinPhotos, withInlinePhoto } from '../modules/photo/split.js';
import { uploadWithPhoto } from './storage.js';

// c — облако (cloud-sync); colls — STOCK_COLLS / KITCHEN_COLLS;
// o.onData(товары с фото); o.hasLocal / o.uploadLocal / o.onServer / o.onFail — как у c.listen; o.canMigrate()
export function listenWithPhotos(c, colls, o) {
  let raw = null, pics = {};               // raw — товары из облака (без фото), pics — id -> { photo, cut }
  const emit = () => { if (raw) o.onData(joinPhotos(raw, pics)); }; // пока товаров нет — на телефоне уже свои, с фото
  c.listen(colls.photos, { kind: 'photo', onData: p => { pics = p; emit(); } });
  c.listen(colls.items, {
    kind: 'docs',
    onServer: o.onServer, onFail: o.onFail, hasLocal: o.hasLocal,
    uploadLocal: () => { for (const it of o.uploadLocal()) uploadWithPhoto(colls, it); },
    onData: (items, { server }) => {
      raw = items;
      emit();
      if (server && o.canMigrate()) for (const it of withInlinePhoto(items)) uploadWithPhoto(colls, it);
    },
  });
}
