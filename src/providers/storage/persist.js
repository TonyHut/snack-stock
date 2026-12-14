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
