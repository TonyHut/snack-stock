// Общая логика синхронизации с любым облаком «документов»:
// - пишем по одному запросу на документ;
// - количество меняем «прибавь d» (patch с inc), если облако это умеет — тогда правки двух людей складываются;
// - слушаем изменения из облака и отдаём их приложению.
// Конкретное облако (Claude, Firebase) передаёт сюда объект db с методами:
//   db.doc(path).set(data, stamp) / .delete()   stamp (необязательно) — имя поля, куда облако само впишет СВОЁ время
//                                                (итерация 31: at у событий истории). Облако без этого — просто игнорирует.
//   db.doc(path).patch(fields, inc)   (необязательно) поменять только эти поля; inc = { поле: на сколько изменить }
//   db.batch(ops)                     (необязательно) несколько записей разом: либо все, либо ни одной (итерация 32).
//      op = { path, set, stamp } | { path, patch, inc } | { path, del: true }
//   db.collection(name, { since, after }).onSnapshot(onNext, onError) -> (необязательно) функция отписки
//      since (необязательно) — только документы с полем t >= since (время телефона, свежая история)
//      after (необязательно) — только документы, попавшие в облако не раньше after (поле at, время сервера)
// onError(вид, ошибка): вид — 'write' | 'quota' | 'read'.
// Это паттерн «адаптер»: разные облака подгоняем под один интерфейс.

// Время сервера в миллисекундах: у Firestore это объект Timestamp, у других облаков — уже число
const toMs = v => (v && typeof v.toMillis === 'function' ? v.toMillis() : +v || 0);

export function createCloudSync(db, onError) {
  const busy = {}, pend = {};
  const unsubs = [];
  const fail = (path, e) => {
    console.warn('cloud write failed', path, e);
    onError(e && (e.code === 'quota_exceeded' || e.code === 'resource-exhausted') ? 'quota' : 'write', e);
  };

  // Записать документ целиком (data = null — удалить). Пока предыдущая запись того же документа в пути,
  // новая ждёт, а из нескольких ждущих уходит последняя.
  // Возвращает true, если сервер принял запись (false — отказ, undefined — встала в очередь).
  // o.stamp — поле для времени сервера (см. выше); o.quiet — при отказе не предупреждать (вызвавший сам решит, что делать).
  async function put(path, data, o = {}) {
    if (busy[path]) { pend[path] = data; return; }
    busy[path] = true;
    let ok = true;
    try { data === null ? await db.doc(path).delete() : await db.doc(path).set(data, o.stamp); }
    catch (e) { ok = false; if (o.quiet) console.warn('cloud write refused', path, e); else fail(path, e); }
    busy[path] = false;
    if (path in pend) { const d = pend[path]; delete pend[path]; put(path, d); }
    return ok;
  }

  // Поменять только часть полей. fields — записать как есть, inc — прибавить (например { qty: -1 }).
  // full — весь документ, как он сейчас на телефоне: запасной путь, если облако не умеет patch
  // или по этому документу ещё идёт запись целиком (тогда порядок важнее, и пишем целиком).
  function patch(path, fields, inc, full) {
    const ref = db.doc(path);
    if (typeof ref.patch !== 'function' || busy[path]) return put(path, full);
    return Promise.resolve(ref.patch(fields, inc)).catch(e => {
      if (e && e.code === 'not-found') return; // товар удалили на другом телефоне — менять нечего
      fail(path, e);
    });
  }

  // Несколько записей одним пакетом. Облако не умеет пакеты или по этим документам ещё идёт запись — по одной, как раньше.
  // op.full — весь документ для запасного пути patch (см. выше).
  async function batch(ops) {
    if (typeof db.batch !== 'function' || ops.some(op => busy[op.path])) return each(ops);
    try { await db.batch(ops); }
    catch (e) {
      const code = e && e.code;
      // товар удалили на другом телефоне — событие всё равно записываем
      if (code === 'not-found') return each(ops.filter(op => !op.patch));
      // правила базы ещё без поля at (время сервера) — ещё раз без него
      if (code === 'permission-denied' && ops.some(op => op.stamp)) {
        try { await db.batch(ops.map(({ stamp, ...op }) => op)); return; } catch (e2) { return fail('batch', e2); }
      }
      fail('batch', e);
    }
  }
  function each(ops) {
    for (const op of ops) {
      if (op.del) put(op.path, null);
      else if (op.patch) patch(op.path, op.patch, op.inc, op.full);
      else if (op.stamp) Promise.resolve(put(op.path, op.set, { stamp: op.stamp, quiet: true })).then(ok => { if (ok === false) put(op.path, op.set); });
      else put(op.path, op.set);
    }
  }

  // Слушать одну коллекцию. Возвращает функцию «перестать слушать».
  // o.kind: 'docs' — документ = объект с name (товар, холодильник); 'event' — событие истории (есть t);
  //         'photo' — фото товара { photo, cut } (итерация 28);
  //         'log' — старая история: документ = { entries: [...] } за месяц.
  // o.since — только документы с t >= since (если облако умеет).
  // o.hasLocal / o.uploadLocal — первая связь, а облако пустое: залить то, что есть на телефоне.
  // o.onData(объект id -> данные); o.onServer() — пришёл ответ именно с сервера; o.onFail(e).
  function listen(name, o) {
    let first = true;
    const prefix = name + '/';
    const filter = o.since ? { since: o.since } : o.after ? { after: o.after } : undefined;
    const u = db.collection(name, filter).onSnapshot(snap => {
      const server = !snap.metadata.fromCache;
      if (server) o.onServer?.(snap);
      if (first && server) {
        first = false;
        if (snap.empty && o.hasLocal?.()) { o.uploadLocal(); return; }
      }
      const n = {};
      for (const d of snap.docs) {
        const v = d.data({ serverTimestamps: 'estimate' }); // время сервера, которое ещё не пришло, — примерное
        if (o.kind === 'log') { if (v && Array.isArray(v.entries)) n[d.id] = v.entries.slice(); }
        else if (o.kind === 'event') { if (v && v.t) n[d.id] = { ...v, id: d.id, ...(v.at ? { at: toMs(v.at) } : {}) }; }
        else if (o.kind === 'photo') { if (v && v.photo) n[d.id] = v; }
        else if (v && v.name) n[d.id] = { ...v, id: d.id };
      }
      // Ещё не дописанные изменения важнее того, что пришло из облака
      for (const p of Object.keys(pend)) if (p.startsWith(prefix)) {
        const k = p.slice(prefix.length);
        if (o.kind === 'log') n[k] = pend[p].entries.slice();
        else if (pend[p]) n[k] = pend[p]; else delete n[k];
      }
      if (o.kind === 'log' || server || Object.keys(n).length) o.onData(n, { server });
    }, e => { console.warn('cloud read failed', name, e); onError('read', e); o.onFail?.(e); });
    const stopThis = () => { if (typeof u === 'function') u(); const i = unsubs.indexOf(stopThis); if (i >= 0) unsubs.splice(i, 1); };
    unsubs.push(stopThis);
    return stopThis;
  }

  // Перестать слушать облако (например при выходе из аккаунта)
  function stop() { for (const u of unsubs.slice()) u(); }

  return { put, patch, batch, listen, stop };
}
