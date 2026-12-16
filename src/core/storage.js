// Ядро хранения: единая точка, через которую модули сохраняют данные.
// Само ничего не знает про localStorage или облако — это делают провайдеры
// (src/providers/storage/*). Всегда пишем локально + в облако, если оно подключено.
//
// Работа вдвоём (итерация 24). Два правила, чтобы изменения двух людей не затирали друг друга:
// 1) количество уходит в облако не готовым числом («стало 9»), а изменением («прибавь −1»): bumpItem;
// 2) история — каждое событие отдельным документом events/<id> (раньше весь месяц одним списком log/<YYYY-MM>).
// Фото (итерация 28) — отдельным документом photos/<id>: товар маленький, а фото уходит только когда его переснимают.
// Локальный формат (snackstock.v1: items, logs по месяцам) не менялся.
import { state } from './state.js';
import { monthKey } from './utils.js';
import { splitPhoto, photoChanged } from '../modules/photo/split.js';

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

// Коллекции в облаке. logs — новая история (событие = документ); legacy — старая (месяц = документ), только для переноса.
// photos — фото товаров (итерация 28), id документа = id товара.
export const STOCK_COLLS = { items: 'items', logs: 'events', legacy: 'log', photos: 'photos' };
export const KITCHEN_COLLS = { items: 'kitchen', fridges: 'fridges', logs: 'kevents', legacy: 'klog', photos: 'kphotos' };

export function attachCloud(cloudProvider) { cloud = cloudProvider; }

export const saveLocal = () => local.save(state);

// Без количества: при правке названия/фото не перезаписываем qty, которое мог поменять другой человек
const withoutQty = ({ qty, ...rest }) => rest;
// Товар без фото — так он лежит в облаке
const bare = it => splitPhoto(it).item;

// Записать товар (it) в облако: сам товар — в coll, фото — в colls.photos и только если оно поменялось (cur — как было).
function putWithPhoto(colls, it, cur, keepQty) {
  const { item, pic } = splitPhoto(it);
  const path = colls.items + '/' + it.id;
  if (keepQty) cloud.patch(path, withoutQty(item), null, item);
  else cloud.put(path, item);
  if (photoChanged(cur, it) && (pic || cur)) cloud.put(colls.photos + '/' + it.id, pic);
}
// Перенос (первый вход, старые товары с фото внутри): сначала фото, и только если сервер его принял —
// товар без фото. Иначе (например, правила базы ещё не опубликованы) фото осталось бы только в никуда.
export async function uploadWithPhoto(colls, it) {
  if (!cloud) return;
  const { item, pic } = splitPhoto(it);
  if (pic && await cloud.put(colls.photos + '/' + it.id, pic) !== true) return; // не вышло — попробуем при следующем входе
  cloud.put(colls.items + '/' + it.id, item);
}

// --- склад ---
// Новый товар или правка. keepQty — товар уже есть: в облако уходят все поля, кроме количества.
export function saveItem(it, { keepQty = false } = {}) {
  const cur = state.items[it.id];
  if (keepQty && cur) it = { ...it, qty: cur.qty }; // на телефоне тоже — свежее количество, а не то, что было при открытии шторки
  state.items[it.id] = it;
  saveLocal();
  if (cloud) putWithPhoto(STOCK_COLLS, it, cur, keepQty && cur);
}
export function deleteItem(id) {
  const had = state.items[id];
  delete state.items[id];
  saveLocal();
  cloud?.put(STOCK_COLLS.items + '/' + id, null);
  if (had?.photo) cloud?.put(STOCK_COLLS.photos + '/' + id, null);
}
// Количество изменилось на d (it — товар уже с новым qty): в облако — «прибавь d»
export function bumpItem(it, d) {
  state.items[it.id] = it;
  saveLocal();
  cloud?.patch('items/' + it.id, { upd: it.upd || Date.now() }, { qty: d }, bare(it));
}
// Точное количество (пересчёт полки): в облако — только qty, остальные поля не трогаем
export function setItemQty(it) {
  state.items[it.id] = it;
  saveLocal();
  cloud?.patch('items/' + it.id, { qty: it.qty, upd: it.upd || Date.now() }, null, bare(it));
}
// Событие истории -> облако. at — время сервера, когда событие попало в облако (итерация 31): по нему телефон
// при следующем открытии спрашивает «что нового с прошлого раза». Своё at телефона не отправляем — его ставит сервер.
// Если база не приняла (правила ещё старые, без поля at) — пишем без at, чтобы событие не пропало.
function putEvent(coll, e) {
  const { at, ...clean } = e;
  return Promise.resolve(cloud.put(coll + '/' + e.id, clean, { stamp: 'at', quiet: true }))
    .then(ok => { if (ok === false) cloud.put(coll + '/' + e.id, clean); });
}
// История: добавить / убрать одно событие
export function addEvent(e) {
  const mk = monthKey(e.t);
  (state.logs[mk] = state.logs[mk] || []).push(e);
  saveLocal();
  if (cloud) putEvent(STOCK_COLLS.logs, e);
}
export function removeEvent(e) {
  const mk = monthKey(e.t);
  state.logs[mk] = (state.logs[mk] || []).filter(x => x.id !== e.id);
  saveLocal();
  cloud?.put(STOCK_COLLS.logs + '/' + e.id, null);
}
// Залить в облако все события, что есть на телефоне (первый вход, перенос, восстановление копии).
// Повторно безопасно: id события = id документа, второй раз он просто перезапишется тем же.
export function uploadEvents(logs = state.logs, coll = STOCK_COLLS.logs) {
  if (!cloud) return 0;
  let n = 0;
  for (const list of Object.values(logs)) for (const e of list) if (e && e.id) { putEvent(coll, e); n++; }
  return n;
}

// --- кухня ---
// part — 'items' | 'fridges'; data = null — удалить; keepQty — как у saveItem
export function saveKitchenDoc(part, id, data, { keepQty = false } = {}) {
  const cur = state.kitchen[part][id];
  if (keepQty && cur && data) data = { ...data, qty: cur.qty };
  if (data === null) delete state.kitchen[part][id]; else state.kitchen[part][id] = data;
  saveKitchenLocal();
  if (!cloud) return;
  const path = KITCHEN_COLLS[part] + '/' + id;
  if (part === 'items' && data) return putWithPhoto(KITCHEN_COLLS, data, cur, keepQty && cur);
  if (keepQty && data) cloud.patch(path, withoutQty(data), null, data);
  else cloud.put(path, data);
  if (part === 'items' && !data && cur?.photo) cloud.put(KITCHEN_COLLS.photos + '/' + id, null);
}
export function bumpKitchenItem(it, d) {
  state.kitchen.items[it.id] = it;
  saveKitchenLocal();
  cloud?.patch(KITCHEN_COLLS.items + '/' + it.id, { upd: it.upd || Date.now() }, { qty: d }, bare(it));
}
export function setKitchenQty(it) {
  state.kitchen.items[it.id] = it;
  saveKitchenLocal();
  cloud?.patch(KITCHEN_COLLS.items + '/' + it.id, { qty: it.qty, upd: it.upd || Date.now() }, null, bare(it));
}
export function addKitchenEvent(e) {
  const L = state.kitchen.logs, mk = monthKey(e.t);
  (L[mk] = L[mk] || []).push(e);
  saveKitchenLocal();
  if (cloud) putEvent(KITCHEN_COLLS.logs, e);
}
export function removeKitchenEvent(e) {
  const L = state.kitchen.logs, mk = monthKey(e.t);
  L[mk] = (L[mk] || []).filter(x => x.id !== e.id);
  saveKitchenLocal();
  cloud?.put(KITCHEN_COLLS.logs + '/' + e.id, null);
}
