// Общая логика синхронизации с любым облаком «документов»:
// - пишем по одному запросу на документ, последнее изменение побеждает;
// - слушаем изменения из облака и отдаём их приложению.
// Конкретное облако (Claude, Firebase) передаёт сюда объект db с методами:
//   db.doc(path).set(data) / .delete()
//   db.collection(name).onSnapshot(onNext, onError) -> (необязательно) функция отписки
// Это паттерн «адаптер»: разные облака подгоняем под один интерфейс.

export function createCloudSync(db, onError) {
  const busy = {}, pend = {};
  const unsubs = [];

  async function put(path, data) {
    if (busy[path]) { pend[path] = data; return; }
    busy[path] = true;
    try { data === null ? await db.doc(path).delete() : await db.doc(path).set(data); }
    catch (e) { console.warn('cloud write failed', path, e); onError(e && (e.code === 'quota_exceeded' || e.code === 'resource-exhausted') ? 'quota' : 'write'); }
    busy[path] = false;
    if (path in pend) { const d = pend[path]; delete pend[path]; put(path, d); }
  }

  // h: { onSlow, onOnline, onFail, hasLocalItems, uploadAll, onItems(items), onLogs(logs) }
  function watch(h) {
    const timer = setTimeout(h.onSlow, 10000);
    let first = true;
    unsubs.push(db.collection('items').onSnapshot(snap => {
      if (!snap.metadata.fromCache) { clearTimeout(timer); h.onOnline(); }
      if (first && !snap.metadata.fromCache) {
        first = false;
        // Облако пустое, а на телефоне что-то есть — заливаем локальное в облако
        if (snap.empty && h.hasLocalItems()) { h.uploadAll(); return; }
      }
      const n = {};
      for (const d of snap.docs) { const v = d.data(); if (v && v.name) n[d.id] = { ...v, id: d.id }; }
      // Ещё не дописанные изменения важнее того, что пришло из облака
      for (const p of Object.keys(pend)) if (p.startsWith('items/')) {
        const k = p.slice(6);
        if (pend[p]) n[k] = pend[p]; else delete n[k];
      }
      if (!snap.metadata.fromCache || Object.keys(n).length) h.onItems(n);
    }, e => { console.warn('cloud read failed', e); clearTimeout(timer); h.onFail(); }));

    unsubs.push(db.collection('log').onSnapshot(snap => {
      const n = {};
      for (const d of snap.docs) { const v = d.data(); if (v && Array.isArray(v.entries)) n[d.id] = v.entries.slice(); }
      for (const p of Object.keys(pend)) if (p.startsWith('log/')) n[p.slice(4)] = pend[p].entries.slice();
      h.onLogs(n);
    }, () => {}));
  }

  // Перестать слушать облако (например при выходе из аккаунта)
  function stop() { for (const u of unsubs.splice(0)) if (typeof u === 'function') u(); }

  return { put, watch, stop };
}
