// Провайдер: работа без интернета (итерация 34) — регистрируем service worker (src/sw.js).
// Только на настоящем сайте по https (или localhost) и если браузер умеет. Не вышло — приложение работает как раньше.
export function enableOffline() {
  if (!('serviceWorker' in navigator) || !/^https:$|^http:$/.test(location.protocol)) return;
  if (location.protocol === 'http:' && location.hostname !== 'localhost') return;
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('offline mode is off', e));
}
