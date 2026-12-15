// Общая логика синхронизации с любым облаком «документов»:
// - пишем по одному запросу на документ, последнее изменение побеждает;
// - слушаем изменения из облака и отдаём их приложению.
// Конкретное облако (Claude, Firebase) передаёт сюда объект db с методами:
//   db.doc(path).set(data) / .delete()
//   db.collection(name).onSnapshot(onNext, onError) -> (необязательно) функция отписки
// onError(вид, ошибка): вид — 'write' | 'quota' | 'read'.
// Это паттерн «адаптер»: разные облака подгоняем под один интерфейс.

export function createCloudSync(db, onError) {
  const busy = {}, pend = {};
  const unsubs = [];

  async function put(path, data) {
    if (busy[path]) { pend[path] = data; return; }
    busy[path] = true;
    try { data === null ? await db.doc(path).delete() : await db.doc(path).set(data); }
    catch (e) { console.warn('cloud write failed', path, e); onError(e && (e.code === 'quota_exceeded' || e.code === 'resource-exhausted') ? 'quota' : 'write', e); }
    busy[path] = false;
    if (path in pend) { const d = pend[path]; delete pend[path]; put(path, d); }
  }

  // Слушать одну коллекцию документов (общий кусок для склада и кухни).
  // o.kind: 'docs' — документ = объект (товар, холодильник); 'log' — документ = { entries: [...] } за месяц.
  // o.hasLocal / o.uploadLocal — первая связь, а облако пустое: залить то, что есть на телефоне.
  // o.onData(объект id -> данные); o.onServer() — пришёл ответ именно с сервера; o.onFail(e).
  function listen(name, o) {
    let first = true;
    const prefix = name + '/';
    unsubs.push(db.collection(name).onSnapshot(snap => {
      const server = !snap.metadata.fromCache;
      if (server) o.onServer?.();
      if (first && server) {
        first = false;
        if (snap.empty && o.hasLocal?.()) { o.uploadLocal(); return; }
      }
      const n = {};
      for (const d of snap.docs) {
        const v = d.data();
        if (o.kind === 'log') { if (v && Array.isArray(v.entries)) n[d.id] = v.entries.slice(); }
        else if (v && v.name) n[d.id] = { ...v, id: d.id };
      }
      // Ещё не дописанные изменения важнее того, что пришло из облака
      for (const p of Object.keys(pend)) if (p.startsWith(prefix)) {
        const k = p.slice(prefix.length);
        if (o.kind === 'log') n[k] = pend[p].entries.slice();
        else if (pend[p]) n[k] = pend[p]; else delete n[k];
      }
      if (o.kind === 'log' || server || Object.keys(n).length) o.onData(n);
    }, e => { console.warn('cloud read failed', name, e); onError('read', e); o.onFail?.(e); }));
  }

  // h: { onSlow, onOnline, onFail, hasLocalItems, uploadAll, onItems(items), onLogs(logs) }
  function watch(h) {
    const timer = setTimeout(h.onSlow, 10000);
    listen('items', {
      kind: 'docs',
      onServer: () => { clearTimeout(timer); h.onOnline(); },
      hasLocal: h.hasLocalItems,
      uploadLocal: h.uploadAll,
      onData: h.onItems,
      onFail: () => { clearTimeout(timer); h.onFail(); },
    });
    listen('log', { kind: 'log', onData: h.onLogs });
  }

  // Перестать слушать облако (например при выходе из аккаунта)
  function stop() { for (const u of unsubs.splice(0)) if (typeof u === 'function') u(); }

  return { put, watch, listen, stop };
}
