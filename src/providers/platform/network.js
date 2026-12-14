// Провайдер: есть ли интернет. Браузер сам сообщает о смене через события 'online' / 'offline'.
export const isOnline = () => navigator.onLine !== false;

// cb(true | false) — вызывается каждый раз, когда интернет появился или пропал
export function onNetworkChange(cb) {
  window.addEventListener('online', () => cb(true));
  window.addEventListener('offline', () => cb(false));
}
