// Точка входа: собирает приложение из ядра, провайдеров, модулей и UI.
// Здесь только «проводка» — никакой бизнес-логики.
import { $ } from './core/utils.js';
import { state } from './core/state.js';
import { initStorage, initKitchenStorage, attachCloud, saveLocal, saveKitchenLocal, uploadEvents, STOCK_COLLS, KITCHEN_COLLS } from './core/storage.js';
import { listenWithPhotos } from './core/photo-sync.js';
import { STORAGE_KEY, KITCHEN_KEY, HISTORY_SYNC_DAYS, LIVE_HISTORY_DAYS } from './core/config.js';
import { historySince, mergeEvents, missingEntries, addEntries, newestAt, withoutAt, addMissing, CATCHUP_MARGIN } from './modules/history/sync.js';
import { isDone, markDone, getLocalWs, setLocalWs, getMark, setMark, clearMarks } from './providers/storage/flags.js';
import { loadMe, saveMe, watchWorkspace, myInvites } from './providers/firebase/team.js';
import { initTeamView, loadPending } from './ui/views/team.js';
import { canEditNow } from './modules/team/team.js';
import { toast } from './ui/toast.js';
import { createLocalStorage } from './providers/storage/local.js';
import { createMemoryStorage } from './providers/storage/memory.js';
import { openKv } from './providers/storage/idb.js';
import { createDeviceStorage } from './providers/storage/device.js';
import { DEMO } from './core/demo.js';
import { sampleStock, sampleKitchen } from './modules/demo/sample.js';
import { connectClaudeCloud } from './providers/storage/claude-cloud.js';
import { requestPersistentStorage } from './providers/storage/persist.js';
import { getFirebase, isFirebaseConfigured } from './providers/firebase/app.js';
import { onUserChanged } from './providers/firebase/auth.js';
import { isOnline, onNetworkChange } from './providers/platform/network.js';
import { connectFirebaseCloud } from './providers/firebase/store.js';
import { render, renderHistIfOpen, show, showWarn, resort } from './ui/render.js';
import { initToast } from './ui/toast.js';
import { initSheet } from './ui/sheet.js';
import { initOrderView } from './ui/views/order.js';
import { initMoreView } from './ui/views/more.js';
import { moveSheet } from './ui/sheets/move.js';
import { itemSheet } from './ui/sheets/item.js';
import { bulkSheet } from './ui/sheets/bulk.js';
import { initScanButtons } from './ui/sheets/barcode.js';
import { showInAppBar } from './ui/sheets/camera-help.js';
import { watchCamera } from './providers/platform/camera.js';
import { initUpdater } from './ui/updater.js';
import { initFab } from './ui/fab.js';
import { enableOffline } from './providers/platform/offline.js';
import { restockSheet } from './ui/sheets/restock.js';
import { waveIn } from './ui/fx.js';
import { kitchenMoveSheet } from './ui/sheets/kitchen-move.js';
import { kitchenOrderSheet } from './ui/sheets/kitchen-order.js';
import { fridgeSheet } from './ui/sheets/fridge.js';
import { initKitchenScan, newKitchenItem } from './ui/sheets/kitchen-scan.js';
import { initTheme } from './ui/theme.js';
import { report } from './core/errors.js';
import { createJournal } from './modules/errors/journal.js';
import { createLocalErrorLog } from './providers/errors/local-log.js';
import { createFirestoreErrorLog } from './providers/errors/firestore-log.js';
import { catchGlobalErrors } from './providers/platform/global-errors.js';
import { loadErrMap } from './providers/platform/errmap.js';
import { CURRENT_VERSION } from './providers/platform/updates.js';
import { initErrorPopup } from './ui/error-popup.js';
import { initErrorsView } from './ui/views/errors.js';

// 0) Ошибки — первыми, чтобы поймать всё, что случится дальше.
// Ядро (core/errors.js) собирает запись -> журнал (место в коде, телефон, облако) и попап.
// В демо журнал только в памяти и облако не подключается: ничего никуда не пишется.
const journal = createJournal({
  local: createLocalErrorLog({ persist: !DEMO }),
  loadMap: loadErrMap,
  device: { ua: navigator.userAgent, ver: CURRENT_VERSION },
  pageUrl: location.href,
});
catchGlobalErrors((e, code) => report(e, { code }));

// 1) Данные с телефона — без ожидания сети
// Демо (?demo): пример в памяти вместо телефона — провайдеры взаимозаменяемы, остальной код не знает разницы
// Итерация 41: на телефоне данные лежат в IndexedDB (много места). Первый раз они переезжают туда из localStorage.
// Нет IndexedDB (старый браузер, артефакт Claude) — остаёмся на localStorage, как раньше.
// ready — Promise: отрисовка и облако ждут, пока данные прочитаются (обычно это доли секунды).
const ready = DEMO ? openDemo() : openDevice().catch(e => report(e, { code: 'ERR-STORE-02' }));

function openDemo() {
  state.mode = 'demo';
  $('demoBar').classList.remove('hide');
  return Promise.all([initStorage(createMemoryStorage(sampleStock())), initKitchenStorage(createMemoryStorage(sampleKitchen()))]);
}

async function openDevice() {
  requestPersistentStorage(); // не ждём ответа: приложение работает в любом случае
  // Запись на телефон не прошла: сказать один раз за запуск (красный попап + журнал) и забыть метки истории —
  // при следующем запуске история скачается из облака целиком, без дыр.
  let told = false;
  const onFail = e => { clearMarks(); if (!told) { told = true; report(e, { code: 'ERR-STORE-01' }); } };
  const STOCK = { key: STORAGE_KEY, fields: ['items', 'logs'], name: 'v1' };
  const KITCHEN = { key: KITCHEN_KEY, fields: ['fridges', 'items', 'logs'], name: 'kitchen' }; // кухня — свой ключ
  const old = p => createLocalStorage(p.key, p.fields, { onFail });
  let kv = null;
  try { kv = await openKv(); } catch (e) { report(e, { code: 'ERR-STORE-02', quiet: true }); }
  for (const [p, init] of [[STOCK, initStorage], [KITCHEN, initKitchenStorage]]) {
    if (!kv) { await init(old(p)); continue; }
    try { await init(createDeviceStorage({ kv, name: p.name, fields: p.fields, legacy: old(p), onFail })); }
    catch (e) { report(e, { code: 'ERR-STORE-02', quiet: true }); await init(old(p)); } // IndexedDB не читается — старое хранилище
  }
}

// 2) Обработчики интерфейса
initTheme(); // тема — первой, чтобы страница сразу была в нужных цветах
initToast();
initErrorPopup(journal.locate);
initErrorsView(journal);
initSheet();
initOrderView();
initMoreView();
initScanButtons();
initKitchenScan();
watchCamera(); // узнать, не запрещена ли камера (не ждём ответа)
showInAppBar(); // открыто внутри мессенджера -> подсказка открыть в браузере

// Один обработчик кликов на всё приложение (делегирование событий):
// кнопки помечены data-атрибутами, а мы смотрим, какой атрибут у нажатой.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-chip],[data-kopen],[data-kchip],[data-hof],[data-act],[data-v]');
  if (!t) return;
  const act = t.dataset.act;
  // Viewer только смотрит: шторки, которые меняют данные, не открываем (база всё равно не даст записать)
  if ((t.dataset.open || t.dataset.kopen || ['add', 'bulk', 'run', 'kadd', 'kfridge', 'kfridge-edit'].includes(act)) && !canEditNow()) {
    toast('View only. Ask the owner to let you edit.');
    return;
  }
  if (t.dataset.open) moveSheet(t.dataset.open);
  else if (t.dataset.chip) { state.filter = t.dataset.chip; resort(); }
  else if (t.dataset.kopen) kitchenMoveSheet(t.dataset.kopen);
  else if (t.dataset.kchip) { state.kFilter = t.dataset.kchip; resort(); }
  else if (t.dataset.hof) { state.histOf = t.dataset.hof; render(); }
  else if (act === 'add') itemSheet();
  else if (act === 'bulk') bulkSheet();
  else if (act === 'run') restockSheet();
  else if (act === 'kadd') newKitchenItem();
  else if (act === 'korder') kitchenOrderSheet();
  else if (act === 'kfridge') fridgeSheet();
  else if (act === 'kfridge-edit') fridgeSheet(state.kFilter);
  else if (t.dataset.v) show(t.dataset.v);
});
$('q').oninput = resort;
$('kq').oninput = resort;
// iPhone показывает :active (кнопка «проседает») только если на странице есть слушатель touchstart
document.addEventListener('touchstart', () => {}, { passive: true });

// Интернет пропал/появился — обновляем значок синхронизации
state.online = isOnline();
onNetworkChange(online => { state.online = online; render(); });

ready.then(() => { render(); waveIn(); }); // карточки появляются волной при открытии — когда данные уже прочитаны
initFab(); // круглая «+» уезжает, пока листаешь вниз (итерация 37)
initUpdater(); // новая версия на сайте -> обновиться (важно для иконки на экране «Домой»)
enableOffline(); // без интернета приложение открывается из сохранённой копии (итерация 34)

// 3) Облако: внутри артефакта — облако Claude, на сайте — Firebase после входа
const onCloudError = (kind, e) => {
  report(e, { code: { write: 'ERR-SAVE-01', quota: 'ERR-SAVE-02', read: 'ERR-SYNC-01' }[kind] });
  if (kind === 'read') return; // про чтение склада предупреждает onFail ниже
  showWarn(kind === 'quota'
    ? 'Storage is full: delete old items or history.'
    : 'Could not save to the cloud just now. It is kept on this phone and will retry on next change.');
};

let cloud = null;

// Подключить облако: все изменения пишутся туда, изменения из облака приходят сюда.
// wsKey — чьё это облако (uid вошедшего или 'claude'): нужно, чтобы перенос истории был один раз на склад.
function startSync(c, mode, wsKey) {
  cloud = c;
  attachCloud(c);
  state.mode = mode;
  const slow = setTimeout(() => showWarn('Cloud data can\'t be reached yet. Showing what is saved on this phone.'), 10000);
  listenWithPhotos(c, STOCK_COLLS, {
    onServer: () => { clearTimeout(slow); showWarn(''); },
    hasLocal: () => Object.keys(state.items).length > 0,
    uploadLocal: () => Object.values(state.items),
    current: () => state.items,
    onData: items => { state.items = items; saveLocal(); render(); },
    onFail: () => { clearTimeout(slow); state.mode = 'local'; showWarn('Cloud saving is off for now; changes stay on this phone.'); render(); },
    canMigrate: canEditNow,
  });
  syncHistory(c, wsKey, STOCK_COLLS, () => state.logs, logs => { state.logs = logs; saveLocal(); });
  // Кухня: те же правила, свои коллекции. Ошибка чтения кухни склад не ломает.
  const K = state.kitchen;
  c.listen(KITCHEN_COLLS.fridges, {
    kind: 'docs',
    hasLocal: () => Object.keys(K.fridges).length > 0,
    uploadLocal: () => { for (const x of Object.values(K.fridges)) c.put(KITCHEN_COLLS.fridges + '/' + x.id, x); },
    onData: data => { K.fridges = data; saveKitchenLocal(); render(); },
  });
  listenWithPhotos(c, KITCHEN_COLLS, {
    hasLocal: () => Object.keys(K.items).length > 0,
    uploadLocal: () => Object.values(K.items),
    current: () => K.items,
    onData: data => { K.items = data; saveKitchenLocal(); render(); },
    canMigrate: canEditNow,
  });
  syncHistory(c, wsKey, KITCHEN_COLLS, () => state.kitchen.logs, logs => { state.kitchen.logs = logs; saveKitchenLocal(); });
  render();
}

// История (итерация 24): каждое событие — отдельный документ в облаке.
// 1) Один раз на этом телефоне для этого склада — перенос: всё, что есть на телефоне, и старая облачная история
//    (документы «месяц = список») -> отдельные события. Повтор безопасен: id события = id документа.
// 2) Firebase (итерация 31): вся история живёт на телефоне. Из облака:
//    - живое окно LIVE_HISTORY_DAYS: эти события берём из облака целиком (там правда, включая Undo с других телефонов);
//    - догрузка: события, что попали в облако после метки (время сервера at), — только добавляем, ничего не удаляем.
//      Так приходят и события телефона, который долго был без сети (время у них старое, а в облако попали сейчас).
//      Первый раз на этом телефоне метки нет — скачиваем всю историю склада один раз.
//    Облако без времени сервера (Claude) — как раньше: окно HISTORY_SYNC_DAYS.
function syncHistory(c, wsKey, colls, get, set) {
  const flag = colls.logs + '.' + wsKey;
  if (!isDone(flag)) {
    uploadEvents(get(), colls.logs);
    const stop = c.listen(colls.legacy, {
      kind: 'log',
      onData: (legacy, { server }) => {
        if (!server) return; // ждём ответа сервера, а не кэша телефона
        stop();
        const add = missingEntries(get(), legacy);
        if (add.length) { set(addEntries(get(), add)); uploadEvents({ add }, colls.logs); renderHistIfOpen(); }
        markDone(flag);
      },
    });
  }
  if (state.mode !== 'firebase') {
    const since = historySince(HISTORY_SYNC_DAYS);
    c.listen(colls.logs, { kind: 'event', since, onData: events => { set(mergeEvents(get(), events, since)); renderHistIfOpen(); } });
    return;
  }
  const since = historySince(LIVE_HISTORY_DAYS);
  c.listen(colls.logs, { kind: 'event', since, onData: events => { set(mergeEvents(get(), withoutAt(events), since)); renderHistIfOpen(); } });
  const key = colls.logs + '.' + wsKey, mark = getMark(key);
  c.listen(colls.logs, {
    kind: 'event',
    after: mark ? mark - CATCHUP_MARGIN : undefined, // без метки — вся история, один раз
    onData: (events, { server }) => {
      const next = addMissing(get(), events);
      if (next) { set(next); renderHistIfOpen(); }
      // Метка — по времени сервера. Если у событий его ещё нет (все старые) — «сутки назад» по часам телефона.
      if (server) setMark(key, newestAt(events, getMark(key)) || Date.now() - 24 * 3600e3);
    },
  });
}

function stopSync() {
  if (cloud) cloud.stop();
  cloud = null;
  attachCloud(null);
  journal.attachCloud(null);
  state.mode = 'local';
}

// --- Склады и команда (итерация 27) ---
// Человек может состоять в нескольких складах (свой + по приглашению). На телефоне хранится один — открытый.
let stopWs = null;     // перестать следить за документом склада
let me = null;         // users/{uid}: { current, spaces }

function setRole(role) {
  document.documentElement.dataset.role = role || ''; // viewer -> CSS прячет кнопки, которые меняют данные
}

// Открыть склад wsId: сменить данные на телефоне, подключить облако, следить за ролями.
async function openWorkspace(user, wsId) {
  stopSync();
  if (stopWs) { stopWs(); stopWs = null; }
  // Данные на телефоне — от другого склада? Убрать (они в базе), чтобы не смешать склады.
  const was = getLocalWs() || user.uid; // до итерации 27 на телефоне был только свой склад
  if (was !== wsId) {
    state.items = {}; state.logs = {};
    state.kitchen = { fridges: {}, items: {}, logs: {} };
    saveLocal(); saveKitchenLocal();
  }
  setLocalWs(wsId);
  state.ws = { id: wsId, name: '', role: wsId === user.uid ? 'owner' : '', members: {}, names: {} };
  setRole(state.ws.role);
  startSync(await connectFirebaseCloud(user, { onError: onCloudError, wsId }), 'firebase', wsId);
  journal.attachCloud(createFirestoreErrorLog(user, wsId)); // ошибки -> в журнал открытого склада (видит владелец)
  stopWs = watchWorkspace(wsId, data => {
    const role = data && data.members ? data.members[user.uid] : null;
    if (!role) { // меня убрали из склада (или склада нет) -> обратно в свой
      if (wsId !== user.uid) { toast('You no longer have access to that stockroom'); forgetSpace(user, wsId); }
      return;
    }
    state.ws = { id: wsId, name: data.name || '', role, members: data.members, names: data.names || {} };
    if (me && wsId !== user.uid && me.spaces[wsId] !== state.ws.name) { me.spaces[wsId] = state.ws.name; saveMe(user, me).catch(() => {}); }
    setRole(role);
    render();
    loadPending();
  }, e => {
    // Убрали из склада -> база больше не даёт его читать: возвращаемся в свой
    if (e && e.code === 'permission-denied' && wsId !== user.uid) { toast('You no longer have access to that stockroom'); forgetSpace(user, wsId); return; }
    report(e, { code: 'ERR-SYNC-01', quiet: true });
  });
  if (me && me.current !== wsId) { me.current = wsId; saveMe(user, me).catch(e => report(e, { code: 'ERR-TEAM-01', quiet: true })); }
  render();
}

async function forgetSpace(user, wsId) {
  if (me) { delete me.spaces[wsId]; me.current = user.uid; await saveMe(user, me).catch(() => {}); }
  await openWorkspace(user, user.uid);
}

async function reloadInvites(user) {
  state.invites = await myInvites(user).catch(e => { report(e, { code: 'ERR-TEAM-01', quiet: true }); return []; });
  render();
}

async function signedIn(user) {
  me = await loadMe(user).catch(() => ({ current: user.uid, spaces: {} }));
  me.spaces = me.spaces || {};
  state.spaces = me.spaces;
  const target = me.current && (me.current === user.uid || me.spaces[me.current]) ? me.current : user.uid;
  await openWorkspace(user, target);
  await reloadInvites(user);
  if (state.invites.length) toast(`You are invited to ${state.invites[0].wsName}. Open More → Team to join.`);
}

initTeamView({
  openWorkspace: wsId => openWorkspace(state.user, wsId),
  reloadInvites: () => reloadInvites(state.user),
  joined: async inv => {
    me.spaces[inv.ws] = inv.wsName;
    await openWorkspace(state.user, inv.ws);
    await reloadInvites(state.user);
  },
  left: wsId => forgetSpace(state.user, wsId),
  onUser: async u => { state.user = u; await reloadInvites(u); },
});

(async () => {
  if (DEMO) return; // в демо никакого облака и входа: ничего не уходит в базу
  await ready; // сначала данные с телефона: облако сравнивает с ними (есть ли что залить в пустое облако)
  const claudeCloud = await connectClaudeCloud({ onError: onCloudError });
  if (claudeCloud) { startSync(claudeCloud, 'claude', 'claude'); return; }
  showWarn('');
  if (!isFirebaseConfigured()) return;
  getFirebase();
  onUserChanged(async user => {
    stopSync();
    if (stopWs) { stopWs(); stopWs = null; }
    state.user = user;
    state.authReady = true;
    state.ws = null; state.invites = []; state.spaces = {}; me = null;
    setRole('');
    if (user) {
      try { await signedIn(user); }
      catch (e) { report(e, { code: 'ERR-SYNC-02', quiet: true }); showWarn('Could not open your online stock. Changes stay on this phone for now.'); }
    } else setLocalWs(null);
    render();
  });
})();
