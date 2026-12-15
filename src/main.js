// Точка входа: собирает приложение из ядра, провайдеров, модулей и UI.
// Здесь только «проводка» — никакой бизнес-логики.
import { $ } from './core/utils.js';
import { state } from './core/state.js';
import { initStorage, attachCloud, saveLocal, saveLog } from './core/storage.js';
import { createLocalStorage } from './providers/storage/local.js';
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
import { initUpdater } from './ui/updater.js';
import { restockSheet } from './ui/sheets/restock.js';
import { waveIn } from './ui/fx.js';
import { initTheme } from './ui/theme.js';

// 1) Данные с телефона — сразу, без ожидания сети
initStorage(createLocalStorage());
requestPersistentStorage(); // не ждём ответа: приложение работает в любом случае

// 2) Обработчики интерфейса
initTheme(); // тема — первой, чтобы страница сразу была в нужных цветах
initToast();
initSheet();
initOrderView();
initMoreView();
initScanButtons();

// Один обработчик кликов на всё приложение (делегирование событий):
// кнопки помечены data-атрибутами, а мы смотрим, какой атрибут у нажатой.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-open],[data-chip],[data-act],[data-v]');
  if (!t) return;
  if (t.dataset.open) moveSheet(t.dataset.open);
  else if (t.dataset.chip) { state.filter = t.dataset.chip; resort(); }
  else if (t.dataset.act === 'add') itemSheet();
  else if (t.dataset.act === 'bulk') bulkSheet();
  else if (t.dataset.act === 'run') restockSheet();
  else if (t.dataset.v) show(t.dataset.v);
});
$('q').oninput = resort;
// iPhone показывает :active (кнопка «проседает») только если на странице есть слушатель touchstart
document.addEventListener('touchstart', () => {}, { passive: true });

// Интернет пропал/появился — обновляем значок синхронизации
state.online = isOnline();
onNetworkChange(online => { state.online = online; render(); });

render();
waveIn(); // карточки появляются волной при открытии
initUpdater(); // новая версия на сайте -> обновиться (важно для иконки на экране «Домой»)

// 3) Облако: внутри артефакта — облако Claude, на сайте — Firebase после входа
const onCloudError = kind => showWarn(kind === 'quota'
  ? 'Storage is full: delete old items or history.'
  : 'Could not save to the cloud just now. It is kept on this phone and will retry on next change.');

let cloud = null;

// Подключить облако: все изменения пишутся туда, изменения из облака приходят сюда
function startSync(c, mode) {
  cloud = c;
  attachCloud(c);
  state.mode = mode;
  c.watch({
    onSlow: () => showWarn('Cloud data can\'t be reached yet. Showing what is saved on this phone.'),
    onOnline: () => showWarn(''),
    onFail: () => { state.mode = 'local'; showWarn('Cloud saving is off for now; changes stay on this phone.'); render(); },
    hasLocalItems: () => Object.keys(state.items).length > 0,
    uploadAll: () => {
      for (const it of Object.values(state.items)) c.put('items/' + it.id, it);
      for (const mk of Object.keys(state.logs)) saveLog(mk);
    },
    onItems: items => { state.items = items; saveLocal(); render(); },
    onLogs: logs => { state.logs = { ...state.logs, ...logs }; saveLocal(); renderHistIfOpen(); },
  });
  render();
}

function stopSync() {
  if (cloud) cloud.stop();
  cloud = null;
  attachCloud(null);
  state.mode = 'local';
}

(async () => {
  const claudeCloud = await connectClaudeCloud({ onError: onCloudError });
  if (claudeCloud) { startSync(claudeCloud, 'claude'); return; }
  showWarn('');
  if (!isFirebaseConfigured()) return;
  getFirebase();
  onUserChanged(async user => {
    stopSync();
    state.user = user;
    state.authReady = true;
    if (user) {
      try { startSync(await connectFirebaseCloud(user, { onError: onCloudError }), 'firebase'); }
      catch (e) { console.warn(e); showWarn('Could not open your online stock. Changes stay on this phone for now.'); }
    }
    render();
  });
})();
