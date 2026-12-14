// Провайдер: есть ли на сайте новая версия приложения.
// Иконка с экрана «Домой» на iPhone часто не перезагружает страницу, а «будит» старую.
// Поэтому мы сами спрашиваем у сайта version.json (в обход кэша) и сравниваем с версией в коде.
/* global APP_VERSION */
export const CURRENT_VERSION = typeof APP_VERSION === 'string' ? APP_VERSION : 'dev';

// Вернёт новую версию (строку) или null, если обновлять нечего / нет интернета / мы не на сайте
export async function checkForUpdate() {
  if (!/^https?:$/.test(location.protocol)) return null;
  try {
    const r = await fetch(new URL('version.json', location.href), { cache: 'no-store' });
    if (!r.ok) return null;
    const { version } = await r.json();
    return version && version !== CURRENT_VERSION ? version : null;
  } catch (e) { return null; }
}

// Перезагрузка именно новой версии: ?v=... делает адрес новым, и браузер не берёт старую копию из кэша
export function reloadTo(version) {
  const u = new URL(location.href);
  u.searchParams.set('v', version);
  location.replace(u.href);
}
