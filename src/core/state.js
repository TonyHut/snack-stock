// Общее состояние приложения. Один объект на всё приложение:
// модули читают и меняют его, а UI перерисовывается по нему.
export const state = {
  items: {},       // id -> товар { id, name, cat, qty, icon, photo, cut, barcode, created, upd }
  logs: {},        // 'YYYY-MM' -> [события { id, t, item, name, d, after, k }]
  mode: 'local',   // где синхронизируем: 'local' (только телефон), 'claude' (артефакт), 'firebase' (своя база)
  user: null,      // вошедший пользователь { uid, email } или null
  online: true,    // есть ли интернет (для значка синхронизации)
  authReady: false,// уже знаем, вошёл ли пользователь (чтобы не мигать подсказкой)
  filter: 'All',   // фильтр списка: All / Low / категория
  view: 'stock',   // открытая вкладка: stock / order / hist / more
};
