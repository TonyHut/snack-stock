// Ловушка для всех ошибок, которые никто не поймал (try/catch).
// window 'error' — ошибка в обычном коде; 'unhandledrejection' — в async-коде (Promise без .catch).
// cb(ошибка, код) — дальше решает ядро (core/errors.js).
export function catchGlobalErrors(cb) {
  window.addEventListener('error', e => {
    if (!e.error && !e.message) return; // не загрузилась картинка/скрипт — это не ошибка кода
    cb(e.error || new Error(e.message), 'ERR-JS-01');
  });
  window.addEventListener('unhandledrejection', e => cb(e.reason, 'ERR-JS-02'));
}
