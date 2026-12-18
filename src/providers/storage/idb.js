// Провайдер: «ключ → значение» в IndexedDB (итерация 41). Это большое хранилище браузера: сотни МБ вместо ~5 МБ
// у localStorage. Сам ничего не знает про товары: читает все записи, чей ключ начинается с prefix,
// и пишет пачку записей одной транзакцией (всё или ничего).
// Интерфейс kv (его же повторяет память в тестах): read(prefix) -> Promise<Map>, write(puts, dels) -> Promise.
const STORE = 'kv';

// IndexedDB сообщает о результате событиями (onsuccess / onerror). Заворачиваем запрос в Promise, чтобы писать await.
const done = req => new Promise((res, rej) => {
  req.onsuccess = () => res(req.result);
  req.onerror = () => rej(req.error);
});

// Открыть базу. Не открылась за wait мс (бывает в старых Safari и встроенных браузерах) — ошибка,
// и main.js останется на старом хранилище (localStorage).
// Открываем без номера версии — какая есть. Если «полки» kv в ней нет — открываем ещё раз с версией +1 и создаём.
function openDb(name, wait) {
  const once = version => new Promise((res, rej) => {
    const req = version ? indexedDB.open(name, version) : indexedDB.open(name);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  const go = async () => {
    if (typeof indexedDB === 'undefined' || !indexedDB) throw new Error('IndexedDB is not available here');
    let db = await once();
    if (!db.objectStoreNames.contains(STORE)) { const v = db.version + 1; db.close(); db = await once(v); }
    db.onversionchange = () => db.close(); // другая вкладка обновляет базу — не мешаем
    return db;
  };
  return new Promise((res, rej) => {
    let late = false;
    const timer = setTimeout(() => { late = true; rej(new Error('IndexedDB did not open in time')); }, wait);
    go().then(db => { clearTimeout(timer); if (late) db.close(); else res(db); }, e => { clearTimeout(timer); rej(e); });
  });
}

export async function openKv(name = 'snackstock', { wait = 3000 } = {}) {
  let db = await openDb(name, wait);
  // iPhone иногда теряет соединение с базой, пока приложение в фоне («Connection to Indexed Database server lost»).
  // Тогда открываем базу заново и пробуем ещё раз — один раз.
  const run = async fn => {
    try { return await fn(db); }
    catch (e) { db = await openDb(name, wait); return fn(db); }
  };
  return {
    read: prefix => run(async d => {
      const st = d.transaction(STORE, 'readonly').objectStore(STORE);
      const range = IDBKeyRange.bound(prefix, prefix + '\uffff');
      const [keys, vals] = await Promise.all([done(st.getAllKeys(range)), done(st.getAll(range))]);
      return new Map(keys.map((k, i) => [k, vals[i]]));
    }),
    write: (puts, dels = []) => run(d => new Promise((res, rej) => {
      const tx = d.transaction(STORE, 'readwrite'), st = tx.objectStore(STORE);
      for (const [k, v] of puts) st.put(v, k); // значение копируется прямо здесь (structured clone)
      for (const k of dels) st.delete(k);
      tx.oncomplete = () => res();
      tx.onerror = tx.onabort = () => rej(tx.error || new Error('IndexedDB write was cancelled'));
      tx.commit?.(); // «записывай сейчас», не дожидаясь конца кода: меньше шанс потерять запись, если закрыть приложение
    })),
  };
}
