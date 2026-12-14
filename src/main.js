// Точка входа: собирает приложение из ядра, провайдеров, модулей и UI.
// Здесь только «проводка» — никакой бизнес-логики.
import { $ } from './core/utils.js';
import { state } from './core/state.js';
import { initStorage, attachCloud, saveLocal, saveLog } from './core/storage.js';
import { createLocalStorage } from './providers/storage/local.js';
import { connectClaudeCloud } from './providers/storage/claude-cloud.js';
import { requestPersistentStorage } from './providers/storage/persist.js';
import { render, renderHistIfOpen, show, showWarn } from './ui/render.js';
import { initToast } from './ui/toast.js';
import { initSheet } from './ui/sheet.js';
import { change } from './ui/actions.js';
import { initOrderView } from './ui/views/order.js';
import { initMoreView } from './ui/views/more.js';
import { moveSheet } from './ui/sheets/move.js';
import { itemSheet } from './ui/sheets/item.js';
import { bulkSheet } from './ui/sheets/bulk.js';
import { initScanButtons } from './ui/sheets/barcode.js';

// 1) Данные с телефона — сразу, без ожидания сети
initStorage(createLocalStorage());
requestPersistentStorage(); // не ждём ответа: приложение работает в любом случае

// 2) Обработчики интерфейса
initToast();
initSheet();
initOrderView();
initMoreView();
initScanButtons();

// Один обработчик кликов на всё приложение (делегирование событий):
// кнопки помечены data-атрибутами, а мы смотрим, какой атрибут у нажатой.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-dq],[data-open],[data-chip],[data-act],[data-v]');
  if (!t) return;
  if (t.dataset.dq) change(t.dataset.dq, +t.dataset.d);
  else if (t.dataset.open) moveSheet(t.dataset.open);
  else if (t.dataset.chip) { state.filter = t.dataset.chip; render(); }
  else if (t.dataset.act === 'add') itemSheet();
  else if (t.dataset.act === 'bulk') bulkSheet();
  else if (t.dataset.v) show(t.dataset.v);
});
$('q').oninput = render;

render();

// 3) Облако Claude, если приложение открыто как артефакт
(async () => {
  const cloud = await connectClaudeCloud({
    onError: kind => showWarn(kind === 'quota'
      ? 'Storage is full: delete old items or history.'
      : 'Could not save to the cloud just now. It is kept on this phone and will retry on next change.'),
  });
  if (!cloud) { showWarn(''); return; }
  attachCloud(cloud);
  state.mode = 'cloud';
  cloud.watch({
    onSlow: () => showWarn('Cloud data can\'t be reached yet. Showing what is saved on this phone.'),
    onOnline: () => showWarn(''),
    onFail: () => { state.mode = 'local'; showWarn('Cloud saving is off for now; changes stay on this phone.'); render(); },
    hasLocalItems: () => Object.keys(state.items).length > 0,
    uploadAll: () => {
      for (const it of Object.values(state.items)) cloud.put('items/' + it.id, it);
      for (const mk of Object.keys(state.logs)) saveLog(mk);
    },
    onItems: items => { state.items = items; saveLocal(); render(); },
    onLogs: logs => { state.logs = { ...state.logs, ...logs }; saveLocal(); renderHistIfOpen(); },
  });
  render();
})();
