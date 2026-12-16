// Слушать товары и их фото из облака (две коллекции) и отдавать приложению товары уже с фото (итерация 28).
// Тут же перенос: товар в облаке с фото внутри (до итерации 28) -> фото в отдельный документ, товар без фото.
// Переносит только тот, кто может менять склад (canMigrate): у зрителя правила Firestore запись не пропустят.
import { joinPhotos, withInlinePhoto, photosOf } from '../modules/photo/split.js';
import { uploadWithPhoto } from './storage.js';

// c — облако (cloud-sync); colls — STOCK_COLLS / KITCHEN_COLLS;
// o.onData(товары с фото); o.current() — товары на телефоне сейчас; o.hasLocal / o.uploadLocal / o.onServer / o.onFail — как у c.listen; o.canMigrate()
export function listenWithPhotos(c, colls, o) {
  let raw = null, pics = null;             // raw — товары из облака (без фото), pics — id -> { photo, cut }
  let picsFailed = false;                  // фото прочитать не дали (например, правила базы старые)
  // Отдаём, только когда есть и товары, и фото: иначе на миг стёрли бы фото на телефоне.
  // Фото не читаются — оставляем те, что уже есть на телефоне.
  const emit = () => {
    if (!raw || (!pics && !picsFailed)) return;
    o.onData(joinPhotos(raw, picsFailed ? photosOf(o.current()) : pics));
  };
  c.listen(colls.photos, {
    kind: 'photo',
    onData: (p, { server }) => { if (server || Object.keys(p).length) { pics = p; emit(); } },
    onFail: () => { picsFailed = true; emit(); },
  });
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
