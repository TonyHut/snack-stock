// Автообновление: при открытии и каждый раз, когда приложение снова на экране,
// проверяем, нет ли новой версии. Если человек ничего не редактирует — тихо перезагружаем,
// иначе показываем кнопку «Update», чтобы не потерять то, что он вводит.
import { $ } from '../core/utils.js';
import { checkForUpdate, reloadTo } from '../providers/platform/updates.js';
import { toast } from './toast.js';

const TRIED = 'snackstock.reloadedTo'; // защита от бесконечной перезагрузки

const isBusy = () =>
  $('sheet').classList.contains('open') || !!document.activeElement?.matches('input, textarea, select');

async function run() {
  const v = await checkForUpdate();
  if (!v) return;
  if (!isBusy() && sessionStorage.getItem(TRIED) !== v) {
    sessionStorage.setItem(TRIED, v);
    reloadTo(v);
  } else {
    toast('A new version of the app is ready', () => reloadTo(v), 'Update', 15000);
  }
}

export function initUpdater() {
  run();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
  window.addEventListener('pageshow', e => { if (e.persisted) run(); }); // страница «разбужена» из памяти
}
