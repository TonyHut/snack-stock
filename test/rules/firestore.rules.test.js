// Тесты правил базы (firestore.rules) на эмуляторе Firebase. Запуск: npm run test:rules
// (сам поднимает эмулятор Firestore, гоняет тесты и выключает его; нужна Java).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, increment, serverTimestamp } from 'firebase/firestore';

let env;
const OWNER = 'alice', VIEWER = 'bob', STRANGER = 'eve';
const W = `workspaces/${OWNER}`;
const item = (x = {}) => ({ id: 'i1', name: 'Cola', cat: 'Drink', qty: 10, icon: '🥤', photo: '', barcode: '', created: 1, ...x });
const event = (x = {}) => ({ id: 'e1', t: Date.now(), item: 'i1', name: 'Cola', d: -1, after: 9, k: 'out', machine: 'm1', ...x });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-snack-stock',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  // Склад alice: она владелец, bob — только смотрит. Пишем в обход правил.
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, W), { name: 'My stockroom', owner: OWNER, members: { [OWNER]: 'owner', [VIEWER]: 'viewer' } });
    await setDoc(doc(db, `${W}/items/i1`), item());
    await setDoc(doc(db, `${W}/events/old`), event({ id: 'old', t: Date.now() - 3600e3 }));
    await setDoc(doc(db, `${W}/log/2026-12`), { entries: [] });
  });
});
const as = uid => env.authenticatedContext(uid).firestore();

test('владелец: нормальный товар — можно', async () => {
  await assertSucceeds(setDoc(doc(as(OWNER), `${W}/items/i2`), item({ id: 'i2', name: 'Fanta' })));
});
test('товар: чужое поле, пустое имя, минус, дробь, огромное фото — нельзя', async () => {
  const db = as(OWNER);
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', hack: true })));
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', name: '' })));
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', qty: -1 })));
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', qty: 1.5 })));
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', photo: 'x'.repeat(400001) })));
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'other' })));
});
test('«прибавь −1» (increment) — можно, ниже нуля — нельзя', async () => {
  const db = as(OWNER);
  await assertSucceeds(updateDoc(doc(db, `${W}/items/i1`), { qty: increment(-1), upd: 2 }));
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { qty: increment(-100) }));
});
test('viewer читает, но не пишет; чужой не читает', async () => {
  await assertSucceeds(getDoc(doc(as(VIEWER), `${W}/items/i1`)));
  await assertFails(setDoc(doc(as(VIEWER), `${W}/items/i1`), item({ qty: 0 })));
  await assertFails(getDoc(doc(as(STRANGER), `${W}/items/i1`)));
});
test('событие: правильное — можно, кривое — нельзя', async () => {
  const db = as(OWNER);
  await assertSucceeds(setDoc(doc(db, `${W}/events/e1`), event()));
  await assertFails(setDoc(doc(db, `${W}/events/e2`), event()));                 // id не совпадает с документом
  await assertFails(setDoc(doc(db, `${W}/events/e3`), event({ id: 'e3', k: 'steal' })));
  await assertFails(setDoc(doc(db, `${W}/events/e4`), event({ id: 'e4', extra: 1 })));
});
test('кухня: событие с by — можно', async () => {
  const { machine, ...e } = event({ id: 'k1', fridge: 'f1', by: { uid: OWNER, name: 'alice' } }); // у кухни нет machine
  await assertSucceeds(setDoc(doc(as(OWNER), `${W}/kevents/k1`), e));
});
test('историю нельзя переписать; повтор того же — можно', async () => {
  const db = as(OWNER);
  const old = event({ id: 'old', t: Date.now() - 3600e3 });
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), `${W}/events/old`), old));
  await assertSucceeds(setDoc(doc(db, `${W}/events/old`), old));
  await assertFails(setDoc(doc(db, `${W}/events/old`), { ...old, d: -100 }));
});
test('Undo: свежее событие удалить можно, старое (час назад) — нельзя', async () => {
  const db = as(OWNER);
  await assertSucceeds(setDoc(doc(db, `${W}/events/e1`), event()));
  await assertSucceeds(deleteDoc(doc(db, `${W}/events/e1`)));
  await assertFails(deleteDoc(doc(db, `${W}/events/old`)));
});
test('старая история (log) — только читать', async () => {
  await assertSucceeds(getDoc(doc(as(OWNER), `${W}/log/2026-12`)));
  await assertFails(setDoc(doc(as(OWNER), `${W}/log/2026-12`), { entries: [] }));
});
test('холодильник: правильный — можно, с чужим полем — нельзя', async () => {
  const db = as(OWNER);
  await assertSucceeds(setDoc(doc(db, `${W}/fridges/f1`), { id: 'f1', name: 'Fridge 1', created: 1 }));
  await assertFails(setDoc(doc(db, `${W}/fridges/f2`), { id: 'f2', name: 'Fridge 2', x: 1 }));
});

// --- Фото отдельно от товара (итерация 28) ---
test('фото: owner пишет и удаляет, viewer только читает, кривое — нельзя', async () => {
  const db = as(OWNER), pic = { photo: 'data:image/jpeg;base64,AAAA', cut: false };
  await assertSucceeds(setDoc(doc(db, `${W}/photos/i1`), pic));
  await assertSucceeds(setDoc(doc(db, `${W}/kphotos/k1`), { photo: 'data:x' }));
  await assertSucceeds(getDoc(doc(as(VIEWER), `${W}/photos/i1`)));
  await assertFails(setDoc(doc(as(VIEWER), `${W}/photos/i1`), pic));
  await assertFails(getDoc(doc(as(STRANGER), `${W}/photos/i1`)));
  await assertFails(setDoc(doc(db, `${W}/photos/i2`), { ...pic, name: 'x' }));        // чужое поле
  await assertFails(setDoc(doc(db, `${W}/photos/i2`), { photo: '' }));                 // пустое фото
  await assertFails(setDoc(doc(db, `${W}/photos/i2`), { photo: 'x'.repeat(400001) })); // слишком большое
  await assertFails(setDoc(doc(db, `${W}/photos/i2`), { photo: 'x', cut: 'yes' }));
  await assertSucceeds(deleteDoc(doc(db, `${W}/photos/i1`)));
});

// --- Время сервера у события (итерация 31) ---
test('событие: at — только время сервера; повторная запись может обновить только at', async () => {
  const db = as(OWNER), e5 = event({ id: 'e5' });
  await assertSucceeds(setDoc(doc(db, `${W}/events/e5`), { ...e5, at: serverTimestamp() }));
  await assertFails(setDoc(doc(db, `${W}/events/e6`), { ...event({ id: 'e6' }), at: 123 }));    // время с телефона — нельзя
  await assertSucceeds(setDoc(doc(db, `${W}/events/e5`), { ...e5, at: serverTimestamp() }));    // перенос ещё раз
  await assertSucceeds(setDoc(doc(db, `${W}/events/e5`), e5));                                  // старая версия без at
  await assertFails(setDoc(doc(db, `${W}/events/e5`), { ...e5, d: -5, at: serverTimestamp() })); // подмена
});
