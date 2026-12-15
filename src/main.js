// Точка входа: собирает приложение из ядра, провайдеров, модулей и UI.
// Здесь только «проводка» — никакой бизнес-логики.
import { $ } from './core/utils.js';
import { state } from './core/state.js';
import { initStorage, initKitchenStorage, attachCloud, saveLocal, saveKitchenLocal, uploadEvents, STOCK_COLLS, KITCHEN_COLLS } from './core/storage.js';
import { KITCHEN_KEY, HISTORY_SYNC_DAYS } from './core/config.js';
import { historySince, mergeEvents, missingEntries, addEntries } from './modules/history/sync.js';
import { isDone, markDone } from './providers/storage/flags.js';
import { createLocalStorage } from './providers/storage/local.js';
import { createMemoryStorage } from './providers/storage/memory.js';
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

// 1) Данные с телефона — сразу, без ожидания сети
// Демо (?demo): пример в памяти вместо телефона — провайдеры взаимозаменяемы, остальной код не знает разницы
if (DEMO) {
  initStorage(createMemoryStorage(sampleStock()));
  initKitchenStorage(createMemoryStorage(sampleKitchen()));
  state.mode = 'demo';
  $('demoBar').classList.remove('hide');
} else {
  initStorage(createLocalStorage());
  initKitchenStorage(createLocalStorage(KITCHEN_KEY, ['fridges', 'items', 'logs'])); // кухня — свой ключ
  requestPersistentStorage(); // не ждём ответа: приложение работает в любом случае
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

render();
waveIn(); // карточки появляются волной при открытии
initUpdater(); // новая версия на сайте -> обновиться (важно для иконки на экране «Домой»)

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
  c.listen(STOCK_COLLS.items, {
    kind: 'docs',
    onServer: () => { clearTimeout(slow); showWarn(''); },
    hasLocal: () => Object.keys(state.items).length > 0,
    uploadLocal: () => { for (const it of Object.values(state.items)) c.put(STOCK_COLLS.items + '/' + it.id, it); },
    onData: items => { state.items = items; saveLocal(); render(); },
    onFail: () => { clearTimeout(slow); state.mode = 'local'; showWarn('Cloud saving is off for now; changes stay on this phone.'); render(); },
  });
  syncHistory(c, wsKey, STOCK_COLLS, () => state.logs, logs => { state.logs = logs; saveLocal(); });
  // Кухня: те же правила, свои коллекции. Ошибка чтения кухни склад не ломает.
  const K = state.kitchen;
  const kDocs = part => ({
    kind: 'docs',
    hasLocal: () => Object.keys(K[part]).length > 0,
    uploadLocal: () => { for (const x of Object.values(K[part])) c.put(KITCHEN_COLLS[part] + '/' + x.id, x); },
    onData: data => { K[part] = data; saveKitchenLocal(); render(); },
  });
  c.listen(KITCHEN_COLLS.fridges, kDocs('fridges'));
  c.listen(KITCHEN_COLLS.items, kDocs('items'));
  syncHistory(c, wsKey, KITCHEN_COLLS, () => state.kitchen.logs, logs => { state.kitchen.logs = logs; saveKitchenLocal(); });
  render();
}

// История (итерация 24): каждое событие — отдельный документ в облаке.
// 1) Один раз на этом телефоне для этого склада — перенос: всё, что есть на телефоне, и старая облачная история
//    (документы «месяц = список») -> отдельные события. Повтор безопасен: id события = id документа.
// 2) Дальше слушаем события за последние HISTORY_SYNC_DAYS дней и собираем из них историю телефона.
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
  const since = historySince(HISTORY_SYNC_DAYS);
  c.listen(colls.logs, { kind: 'event', since, onData: events => { set(mergeEvents(get(), events, since)); renderHistIfOpen(); } });
}

function stopSync() {
  if (cloud) cloud.stop();
  cloud = null;
  attachCloud(null);
  journal.attachCloud(null);
  state.mode = 'local';
}

(async () => {
  if (DEMO) return; // в демо никакого облака и входа: ничего не уходит в базу
  const claudeCloud = await connectClaudeCloud({ onError: onCloudError });
  if (claudeCloud) { startSync(claudeCloud, 'claude', 'claude'); return; }
  showWarn('');
  if (!isFirebaseConfigured()) return;
  getFirebase();
  onUserChanged(async user => {
    stopSync();
    state.user = user;
    state.authReady = true;
    if (user) {
      try {
        startSync(await connectFirebaseCloud(user, { onError: onCloudError }), 'firebase', user.uid);
        journal.attachCloud(createFirestoreErrorLog(user)); // ошибки этого телефона -> в базу (и те, что были до входа)
      }
      catch (e) { report(e, { code: 'ERR-SYNC-02', quiet: true }); showWarn('Could not open your online stock. Changes stay on this phone for now.'); }
    }
    render();
  });
})();
