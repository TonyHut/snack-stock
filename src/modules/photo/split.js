// Фото отдельно от товара (итерация 28).
// На телефоне товар хранится как раньше: { ..., photo, cut }. В облаке — два документа:
//   items/<id>  — товар без фото (маленький: его рассылают всем при каждом +/−)
//   photos/<id> — { photo, cut } (большой: меняется только когда переснимают фото)
// Здесь только чистые функции: разрезать товар на две части и склеить обратно. DOM и облако не трогаем.

// Товар -> { item: без фото, pic: { photo, cut } или null, если фото нет }
export function splitPhoto(it) {
  const { photo, cut, ...item } = it;
  return { item, pic: photo ? { photo, cut: !!cut } : null };
}

// Фото поменялось? (новое фото, переснято, вырезан фон или фото убрали)
export const photoChanged = (before, after) =>
  !before || (before.photo || '') !== (after.photo || '') || !!before.cut !== !!after.cut;

// Склеить товары из облака с их фото. pics: id -> { photo, cut }.
// Если в самом товаре ещё лежит фото (старая версия приложения или ещё не перенесли) — оно главнее:
// новая версия фото в товар не пишет, значит его туда положили позже.
export function joinPhotos(items, pics = {}) {
  const out = {};
  for (const [id, it] of Object.entries(items)) {
    const p = pics[id];
    out[id] = it.photo || !p ? it : { ...it, photo: p.photo, cut: !!p.cut };
  }
  return out;
}

// Товары в облаке, у которых фото ещё внутри (до итерации 28) — их надо перенести в photos/<id>
export const withInlinePhoto = items => Object.values(items).filter(it => 'photo' in it || 'cut' in it);

// Фото товаров с телефона в виде pics (id -> { photo, cut }) — запасной вариант, если фото из облака не читаются
export const photosOf = items => Object.fromEntries(Object.values(items).filter(it => it.photo).map(it => [it.id, { photo: it.photo, cut: !!it.cut }]));
