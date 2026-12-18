// Итерация 41: данные на телефоне в IndexedDB. Здесь вместо IndexedDB — память с тем же интерфейсом kv
// (read(prefix) / write(puts, dels)); саму IndexedDB в браузере проверяет test/e2e/device-storage.e2e.js.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createDeviceStorage } from '../src/providers/storage/device.js';
import { createLocalStorage, localBoxSize } from '../src/providers/storage/local.js';
import { createMemoryStorage } from '../src/providers/storage/memory.js';
import { initStorage, initKitchenStorage, storedWhere } from '../src/core/storage.js';
import { clearMarks, setMark, getMark } from '../src/providers/storage/flags.js';
import { usageOf, human, sizeOf } from '../src/modules/device/usage.js';
import { state } from '../src/core/state.js';

// «IndexedDB» в памяти. writes — что и когда просили записать; slow — запись ждёт, пока её не отпустят (release)
function memKv({ slow = false, fail = false } = {}) {
  const m = new Map(), writes = [], waiting = [];
  return {
    m, writes,
    release: () => waiting.splice(0).forEach(f => f()),
    read: async prefix => new Map([...m].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k, structuredClone(v)])),
    async write(puts, dels = []) {
      if (fail) throw new Error('QuotaExceededError');
      const copy = puts.map(([k, v]) => [k, structuredClone(v)]); // как IndexedDB: копия в момент вызова
      writes.push({ puts: copy.map(p => p[0]), dels: [...dels] });
      if (slow) await new Promise(r => waiting.push(r));
      for (const [k, v] of copy) m.set(k, v);
      for (const k of dels) m.delete(k);
    },
  };
}
// Старое хранилище (localStorage) в памяти: что лежит и сколько раз в него писали
function oldBox(data) {
  const box = { saves: 0, ...createMemoryStorage(structuredClone(data)) };
  box.save = () => { box.saves++; };
  return box;
}
// localStorage для Node (в браузере он есть сам)
function fakeLocalStorage({ full = false } = {}) {
  const m = new Map();
  globalThis.localStorage = {
    get length() { return m.size; },
    key: i => [...m.keys()][i] ?? null,
    getItem: k => m.has(k) ? m.get(k) : null,
    setItem: (k, v) => { if (full) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); },
    removeItem: k => m.delete(k),
  };
  return m;
}
const PIC = 'data:image/png;base64,AAAA';
const OLD = {
  items: { i1: { id: 'i1', name: 'Cola', qty: 5, photo: PIC, cut: true }, i2: { id: 'i2', name: 'Mars', qty: 2 } },
  logs: { '2026-12': [{ id: 'e1', t: 1, item: 'i1', d: -1, after: 5, k: 'out' }] },
};
const FIELDS = ['items', 'logs'];

beforeEach(() => { delete globalThis.localStorage; });

test('первый запуск: данные переезжают из localStorage, старый ключ не трогаем', async () => {
  const kv = memKv(), legacy = oldBox(OLD);
  const dev = createDeviceStorage({ kv, name: 'v1', fields: FIELDS, legacy });
  assert.deepEqual(await dev.load(), OLD, 'приложение видит то же, что было');
  assert.equal(kv.m.get('v1/items').i1.photo, undefined, 'товар лежит без фото');
  assert.deepEqual(kv.m.get('v1/pic/i1'), { photo: PIC, cut: true }, 'фото — отдельной записью');
  assert.equal(kv.m.has('v1/pic/i2'), false, 'у Mars фото нет — и записи нет');
  assert.deepEqual(kv.m.get('v1/logs'), OLD.logs);
  assert.equal(kv.m.get('v1/meta').from, 'localStorage');
  assert.equal(kv.writes.length, 1, 'всё одной транзакцией вместе с meta');
  assert.equal(legacy.saves, 0, 'в старое хранилище не пишем');
});

test('второй запуск: читаем из IndexedDB, старое хранилище больше не нужно', async () => {
  const kv = memKv();
  await createDeviceStorage({ kv, name: 'v1', fields: FIELDS, legacy: oldBox(OLD) }).load();
  const stale = oldBox({ items: {}, logs: {} }); // даже если старый ключ пуст или устарел — он не важен
  const data = await createDeviceStorage({ kv, name: 'v1', fields: FIELDS, legacy: stale }).load();
  assert.deepEqual(data, OLD, 'фото снова в товаре');
});

test('запись: фото пишется, только когда поменялось; удалили товар — фото стёрто', async () => {
  const kv = memKv();
  const dev = createDeviceStorage({ kv, name: 'v1', fields: FIELDS, legacy: oldBox(OLD) });
  const data = await dev.load();
  data.items.i1 = { ...data.items.i1, qty: 4 };          // −1: фото то же
  dev.save(data); await dev.idle();
  assert.deepEqual(kv.writes.at(-1).puts.sort(), ['v1/items', 'v1/logs'], '±1 не переписывает фото');
  data.items.i1 = { ...data.items.i1, photo: PIC + 'B' }; // пересняли
  dev.save(data); await dev.idle();
  assert.ok(kv.writes.at(-1).puts.includes('v1/pic/i1'));
  delete data.items.i1;
  dev.save(data); await dev.idle();
  assert.deepEqual(kv.writes.at(-1).dels, ['v1/pic/i1']);
  assert.equal(kv.m.has('v1/pic/i1'), false);
});

test('много нажатий подряд, пока идёт запись, — одна следующая запись с последним состоянием', async () => {
  const kv = memKv({ slow: true });
  const dev = createDeviceStorage({ kv, name: 'v1', fields: FIELDS });
  kv.m.set('v1/meta', { v: 1 }); // уже переехали
  const data = await dev.load();
  for (let q = 1; q <= 5; q++) { data.items.i1 = { id: 'i1', name: 'Cola', qty: q }; dev.save(data); }
  assert.equal(kv.writes.length, 1, 'пока первая запись идёт, остальные ждут');
  kv.release(); await new Promise(r => setTimeout(r, 0)); kv.release();
  await dev.idle();
  assert.equal(kv.writes.length, 2, '5 нажатий = 2 записи');
  assert.equal(kv.m.get('v1/items').i1.qty, 5, 'в базе последнее количество');
});

test('запись не прошла: onFail, а фото попробуем записать снова', async () => {
  const kv = memKv(), errs = [];
  const dev = createDeviceStorage({ kv, name: 'v1', fields: FIELDS, onFail: e => errs.push(e.message) });
  kv.m.set('v1/meta', { v: 1 });
  const data = await dev.load();
  const write = kv.write;
  kv.write = async () => { throw new Error('QuotaExceededError'); };
  data.items.i1 = { id: 'i1', name: 'Cola', qty: 1, photo: PIC };
  dev.save(data); await dev.idle();
  assert.deepEqual(errs, ['QuotaExceededError']);
  kv.write = write;
  dev.save(data); await dev.idle();
  assert.ok(kv.writes.at(-1).puts.includes('v1/pic/i1'), 'фото не потерялось');
});

test('переезд не удался: работаем со старыми данными, переезд повторится', async () => {
  const errs = [];
  const dev = createDeviceStorage({ kv: memKv({ fail: true }), name: 'v1', fields: FIELDS, legacy: oldBox(OLD), onFail: e => errs.push(e) });
  assert.deepEqual(await dev.load(), OLD);
  assert.equal(errs.length, 1);
});

test('кухня: свои поля и своё имя, склад не задевает', async () => {
  const kv = memKv();
  const K = { fridges: { f1: { id: 'f1', name: 'Fridge 1' } }, items: { k1: { id: 'k1', name: 'Milk', qty: 1, fridge: 'f1', photo: PIC, cut: false } }, logs: {} };
  await createDeviceStorage({ kv, name: 'kitchen', fields: ['fridges', 'items', 'logs'], legacy: oldBox(K) }).load();
  assert.deepEqual([...kv.m.keys()].sort(), ['kitchen/fridges', 'kitchen/items', 'kitchen/logs', 'kitchen/meta', 'kitchen/pic/k1']);
  const back = await createDeviceStorage({ kv, name: 'kitchen', fields: ['fridges', 'items', 'logs'] }).load();
  assert.deepEqual(back, K);
});

test('initStorage ждёт провайдер, который отвечает не сразу', async () => {
  const dev = createDeviceStorage({ kv: memKv(), name: 'v1', fields: FIELDS, legacy: oldBox(OLD) });
  await initStorage(dev);
  assert.equal(state.items.i1.name, 'Cola');
  assert.equal(storedWhere(), 'device');
  await initKitchenStorage(createMemoryStorage({ fridges: {}, items: {}, logs: {} }));
  assert.deepEqual(state.kitchen.items, {});
});

test('localStorage переполнен: ошибка больше не теряется молча', () => {
  fakeLocalStorage({ full: true });
  const errs = [];
  createLocalStorage('snackstock.v1', FIELDS, { onFail: e => errs.push(e.name) }).save(OLD);
  assert.deepEqual(errs, ['QuotaExceededError']);
});

test('clearMarks забывает только метки истории; localBoxSize считает символы', () => {
  const m = fakeLocalStorage();
  setMark('events.u1', 123); setMark('kevents.u1', 456);
  localStorage.setItem('snackstock.theme', 'minimal');
  assert.equal(getMark('events.u1'), 123);
  clearMarks();
  assert.equal(getMark('events.u1'), 0);
  assert.equal(getMark('kevents.u1'), 0);
  assert.equal(m.get('snackstock.theme'), 'minimal', 'остальное не тронуто');
  assert.equal(localBoxSize(), 'snackstock.theme'.length + 'minimal'.length);
});

test('usageOf: склад, кухня, фото и история отдельно; human — понятные единицы', () => {
  const u = usageOf({ items: OLD.items, logs: OLD.logs, kitchen: { items: {}, logs: {}, fridges: {} } });
  assert.equal(u.stock.photos, PIC.length);
  assert.equal(u.stock.history, sizeOf(OLD.logs));
  assert.ok(u.stock.total > u.stock.photos + u.stock.history - 1);
  assert.equal(u.total, u.stock.total + u.kitchen.total);
  assert.equal(human(45000), '44 KB');
  assert.equal(human(10), '<1 KB');
  assert.equal(human(0), '0 KB');
  assert.equal(human(3.5 * 1048576), '3.5 MB');
  assert.equal(human(12 * 1073741824), '12.0 GB');
});
