// Провайдер: облако аккаунта Claude (работает только внутри артефакта на claude.ai).
// Вне Claude (например на GitHub Pages) connect() вернёт null и приложение
// спокойно работает только с localStorage.
// Интерфейс: put(path, data|null), watch(handlers).

export async function connectClaudeCloud({ onError }) {
  let db = null;
  try {
    if (!window.claude || !claude.use) return null;
    db = await claude.use('db');
  } catch (e) { db = null; }
  return db ? createCloud(db, onError) : null;
}

function createCloud(db, onError) {
  const busy = {}, pend = {};

  // Одна запись за раз на документ; если пришла новая, пока старая пишется, — побеждает последняя.
  async function put(path, data) {
    if (busy[path]) { pend[path] = data; return; }
    busy[path] = true;
    try { data === null ? await db.doc(path).delete() : await db.doc(path).set(data); }
    catch (e) { onError(e && e.code === 'quota_exceeded' ? 'quota' : 'write'); }
    busy[path] = false;
    if (path in pend) { const d = pend[path]; delete pend[path]; put(path, d); }
  }

  // Подписка на изменения из облака (другие устройства).
  // h: { onSlow, onOnline, onFail, hasLocalItems, uploadAll, onItems(items), onLogs(logs) }
  function watch(h) {
    const timer = setTimeout(h.onSlow, 10000);
    let first = true;
    db.collection('items').onSnapshot(snap => {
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
    }, () => { clearTimeout(timer); h.onFail(); });

    db.collection('log').onSnapshot(snap => {
      const n = {};
      for (const d of snap.docs) { const v = d.data(); if (v && Array.isArray(v.entries)) n[d.id] = v.entries.slice(); }
      for (const p of Object.keys(pend)) if (p.startsWith('log/')) n[p.slice(4)] = pend[p].entries.slice();
      h.onLogs(n);
    }, () => {});
  }

  return { put, watch };
}
