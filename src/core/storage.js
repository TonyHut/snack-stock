// Ядро хранения: единая точка, через которую модули сохраняют данные.
// Само ничего не знает про localStorage или облако — это делают провайдеры
// (src/providers/storage/*). Всегда пишем локально + в облако, если оно подключено.
import { state } from './state.js';

let local = null;   // провайдер локального хранения
let cloud = null;   // провайдер облака (может не быть)

export function initStorage(localProvider) {
  local = localProvider;
  const data = local.load();
  state.items = data.items;
  state.logs = data.logs;
}
// Кухня: свой локальный провайдер (другой ключ), то же облако, свои коллекции.
let kitchenLocal = null;
export function initKitchenStorage(localProvider) {
  kitchenLocal = localProvider;
  state.kitchen = kitchenLocal.load();
}
export const saveKitchenLocal = () => kitchenLocal.save(state.kitchen);
// Пути в облаке кухни: kitchen/<id> — продукты, fridges/<id> — холодильники, klog/<YYYY-MM> — история
export const KITCHEN_COLLS = { items: 'kitchen', fridges: 'fridges', logs: 'klog' };

// part — 'items' | 'fridges'; data = null — удалить
export function saveKitchenDoc(part, id, data) {
  if (data === null) delete state.kitchen[part][id]; else state.kitchen[part][id] = data;
  saveKitchenLocal();
  cloud?.put(KITCHEN_COLLS[part] + '/' + id, data);
}
export function saveKitchenLog(mk) {
  saveKitchenLocal();
  cloud?.put(KITCHEN_COLLS.logs + '/' + mk, { entries: state.kitchen.logs[mk] || [] });
}

export function attachCloud(cloudProvider) { cloud = cloudProvider; }

export const saveLocal = () => local.save(state);

export function saveItem(it) {
  state.items[it.id] = it;
  saveLocal();
  cloud?.put('items/' + it.id, it);
}
export function deleteItem(id) {
  delete state.items[id];
  saveLocal();
  cloud?.put('items/' + id, null);
}
export function saveLog(mk) {
  saveLocal();
  cloud?.put('log/' + mk, { entries: state.logs[mk] || [] });
}
