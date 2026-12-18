// Просим браузер считать наши данные важными и не удалять их сам,
// когда мало места или сайт долго не открывали.
// Если браузер не умеет или отказал — просто работаем как раньше.
export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch (e) { return false; }
}

// Сколько места браузер даёт сайту и защищены ли данные от автоочистки (итерация 41, карточка «On this phone»).
// usage — всё, что занял сайт: наши данные, кэш Firebase, библиотеки сканера и фото (service worker).
export async function storageInfo() {
  const out = { quota: 0, usage: 0, persisted: null };
  try {
    if (navigator.storage?.estimate) Object.assign(out, await navigator.storage.estimate());
    if (navigator.storage?.persisted) out.persisted = await navigator.storage.persisted();
  } catch (e) { /* браузер не умеет — покажем без этих цифр */ }
  return out;
}
