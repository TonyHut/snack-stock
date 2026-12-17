// Общее состояние приложения. Один объект на всё приложение:
// модули читают и меняют его, а UI перерисовывается по нему.
export const state = {
  items: {},       // id -> товар { id, name, cat, qty, icon, photo, cut, barcode, created, upd }
  logs: {},        // 'YYYY-MM' -> [события { id, t, item, name, d, after, k }]
  mode: 'local',   // где синхронизируем: 'local' (только телефон), 'claude' (артефакт), 'firebase' (своя база)
  user: null,      // вошедший пользователь { uid, email, verified } или null
  ws: null,        // открытый склад в базе: { id, name, role, members, names } или null (без входа)
  spaces: {},      // в каких складах состоит человек: { wsId: название }
  invites: [],     // приглашения этому человеку: [{ id, ws, wsName, role, by }]
  online: true,    // есть ли интернет (для значка синхронизации)
  authReady: false,// уже знаем, вошёл ли пользователь (чтобы не мигать подсказкой)
  filter: 'All',   // фильтр списка: All / Low / категория
  view: 'home',    // открытая вкладка: home / stock / kitchen / order / more; hist — история (открывается с Главной)
  // Кухня: свои продукты, отдельно от склада. Хранится под своим ключом (snackstock.kitchen).
  kitchen: {
    fridges: {},   // id -> { id, name, created }
    items: {},     // id -> продукт { id, name, fridge, qty, icon, photo, cut, barcode, created, upd }
    logs: {},      // 'YYYY-MM' -> [события { id, t, item, name, fridge, d, after, k, by? }]
  },
  kFilter: 'All',  // фильтр кухни: All / Low / id холодильника
  histOf: 'stock', // какую историю показывать: stock / kitchen
};
