// Синхронизация с облаком (src/providers/storage/cloud-sync.js) на ненастоящей базе
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloudSync } from '../src/providers/storage/cloud-sync.js';

// База в памяти. withPatch = false — как облако Claude (не умеет «прибавь»).
function fakeDb({ withPatch = true } = {}) {
  const ops = [], listeners = {};
  let release = null; // пока не null — запись «в пути» (ждёт)
  const db = {
    ops, listeners,
    hold() { let r; const p = new Promise(x => { r = x; }); release = () => { release = null; r(); }; return p; },
    release: () => release && release(),
    doc: path => ({
      set: data => { ops.push(['set', path, data]); return db.waiting; },
      delete: () => { ops.push(['delete', path]); return db.waiting; },
      ...(withPatch ? { patch: (f, inc) => { ops.push(['patch', path, f, inc]); return Promise.resolve(); } } : {}),
    }),
    collection: (name, o) => ({ onSnapshot: (next) => { listeners[name] = { next, o }; return () => { delete listeners[name]; }; } }),
  };
  return db;
}
const snap = (docs, fromCache = false) => ({ metadata: { fromCache }, empty: !docs.length, docs: docs.map(d => ({ id: d.id, data: () => d })) });

test('patch: умеет — шлём «прибавь», не умеет — документ целиком', () => {
  const a = fakeDb(); createCloudSync(a, () => {}).patch('items/x', { upd: 1 }, { qty: -1 }, { id: 'x', qty: 9 });
  assert.deepEqual(a.ops[0], ['patch', 'items/x', { upd: 1 }, { qty: -1 }]);
  const b = fakeDb({ withPatch: false }); createCloudSync(b, () => {}).patch('items/x', { upd: 1 }, { qty: -1 }, { id: 'x', qty: 9 });
  assert.deepEqual(b.ops[0], ['set', 'items/x', { id: 'x', qty: 9 }]);
});

test('put: пока запись в пути, следующие ждут, уходит последняя', async () => {
  const db = fakeDb(); db.waiting = db.hold();
  const c = createCloudSync(db, () => {});
  c.put('items/x', { v: 1 }); c.put('items/x', { v: 2 }); c.put('items/x', { v: 3 });
  assert.equal(db.ops.length, 1);
  db.waiting = undefined; db.release(); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(db.ops.map(o => o[2].v), [1, 3]);
});

test('listen: since передаётся облаку, события собираются, неотправленное важнее облака', async () => {
  const db = fakeDb(); db.waiting = db.hold();
  const c = createCloudSync(db, () => {});
  let got = null;
  c.listen('events', { kind: 'event', since: 100, onData: n => { got = n; } });
  assert.deepEqual(db.listeners.events.o, { since: 100 });
  c.put('events/e9', { id: 'e9', t: 200 }); c.put('events/e9', null); // второе ждёт в очереди: «удалить»
  db.listeners.events.next(snap([{ id: 'e1', t: 150 }, { id: 'e9', t: 200 }]));
  assert.deepEqual(Object.keys(got), ['e1']);
});

test('listen: первая связь, облако пустое, на телефоне есть — заливаем', () => {
  const db = fakeDb();
  let uploaded = false, data = null;
  createCloudSync(db, () => {}).listen('items', { kind: 'docs', hasLocal: () => true, uploadLocal: () => { uploaded = true; }, onData: n => { data = n; } });
  db.listeners.items.next(snap([], true)); // кэш телефона — ещё не ответ сервера
  assert.equal(uploaded, false);
  db.listeners.items.next(snap([]));
  assert.equal(uploaded, true);
  assert.equal(data, null);
});

test('stop: перестаём слушать всё', () => {
  const db = fakeDb();
  const c = createCloudSync(db, () => {});
  c.listen('items', { kind: 'docs', onData: () => {} });
  c.listen('events', { kind: 'event', onData: () => {} });
  c.stop();
  assert.deepEqual(Object.keys(db.listeners), []);
});

// --- Пакет (итерация 32) ---
const ops2 = [{ path: 'items/x', patch: { upd: 1 }, inc: { qty: -1 }, full: { id: 'x', qty: 9 } }, { path: 'events/e', set: { id: 'e', t: 1 }, stamp: 'at' }];

test('batch: облако умеет — одним пакетом; не умеет — по одной', async () => {
  const a = fakeDb(); const got = [];
  a.batch = async ops => { got.push(ops); };
  await createCloudSync(a, () => {}).batch(ops2);
  assert.equal(got.length, 1);
  assert.equal(a.ops.length, 0);
  const b = fakeDb();
  await createCloudSync(b, () => {}).batch(ops2);
  assert.deepEqual(b.ops.map(o => o[0] + ' ' + o[1]), ['patch items/x', 'set events/e']);
});

test('batch: товар удалён на другом телефоне — событие всё равно пишем; старые правила — ещё раз без at', async () => {
  const a = fakeDb(); const errs = [];
  a.batch = async () => { throw Object.assign(new Error('gone'), { code: 'not-found' }); };
  await createCloudSync(a, k => errs.push(k)).batch(ops2);
  assert.deepEqual(a.ops.map(o => o[0] + ' ' + o[1]), ['set events/e']);
  const b = fakeDb(); const sent = [];
  b.batch = async ops => { sent.push(ops); if (ops.some(o => o.stamp)) throw Object.assign(new Error('no'), { code: 'permission-denied' }); };
  await createCloudSync(b, k => errs.push(k)).batch(ops2);
  assert.equal(sent.length, 2);
  assert.equal(sent[1][1].stamp, undefined);
  assert.deepEqual(errs, []);
});
