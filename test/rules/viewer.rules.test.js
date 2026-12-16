// Итерация 36: «View only» (viewer) не может изменить НИЧЕГО — проверяем каждую коллекцию склада и кухни.
// Это проверка базы (firestore.rules), то есть защита даже от того, кто пишет в обход приложения
// (через консоль браузера, свой скрипт и т. п.). Интерфейс тут ни при чём — бьём прямо в базу.
// Запуск: npm run test:rules
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, increment, deleteField, serverTimestamp, collection, getDocs } from 'firebase/firestore';

let env;
const OWNER = 'alice', VIEWER = 'bob';
const W = `workspaces/${OWNER}`;
const NOW = () => Date.now();
const item = (x = {}) => ({ id: 'i1', name: 'Cola', cat: 'Drink', qty: 10, icon: '🥤', barcode: '', created: 1, ...x });
const kitem = (x = {}) => ({ id: 'k1', name: 'Milk', fridge: 'f1', qty: 5, icon: '🥛', created: 1, ...x });
const event = (x = {}) => ({ id: 'e1', t: NOW(), item: 'i1', name: 'Cola', d: -1, after: 9, k: 'out', machine: 'm1', ...x });
const kevent = (x = {}) => ({ id: 'ke1', t: NOW(), item: 'k1', name: 'Milk', d: -1, after: 4, k: 'out', fridge: 'f1', ...x });
const pic = { photo: 'data:image/jpeg;base64,AAAA', cut: false };

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-snack-stock',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env.cleanup(); });

// Полный склад alice: снеки, кухня, фото, история (свежая и старая). bob — только смотрит.
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore();
    await setDoc(doc(db, W), { name: 'Snacks', owner: OWNER, members: { [OWNER]: 'owner', [VIEWER]: 'viewer' }, names: { [OWNER]: 'alice@test.dev', [VIEWER]: 'bob@test.dev' } });
    await setDoc(doc(db, `${W}/items/i1`), item());
    await setDoc(doc(db, `${W}/photos/i1`), pic);
    await setDoc(doc(db, `${W}/events/fresh`), event({ id: 'fresh' }));                       // свежее — его владелец мог бы отменить (Undo)
    await setDoc(doc(db, `${W}/events/old`), event({ id: 'old', t: NOW() - 3600e3 }));
    await setDoc(doc(db, `${W}/log/2026-12`), { entries: [] });
    await setDoc(doc(db, `${W}/kitchen/k1`), kitem());
    await setDoc(doc(db, `${W}/kphotos/k1`), pic);
    await setDoc(doc(db, `${W}/fridges/f1`), { id: 'f1', name: 'Fridge 1', created: 1 });
    await setDoc(doc(db, `${W}/kevents/kfresh`), kevent({ id: 'kfresh' }));
    await setDoc(doc(db, `${W}/klog/2026-12`), { entries: [] });
  });
});
const viewer = () => env.authenticatedContext(VIEWER, { email: 'bob@test.dev', email_verified: true }).firestore();
const owner = () => env.authenticatedContext(OWNER, { email: 'alice@test.dev', email_verified: true }).firestore();

// --- Сначала: viewer ВИДИТ всё (и снеки, и кухню) — иначе роль бесполезна ---
test('viewer видит и снеки, и кухню, и историю', async () => {
  const db = viewer();
  for (const p of ['items/i1', 'photos/i1', 'events/old', 'log/2026-12', 'kitchen/k1', 'kphotos/k1', 'fridges/f1', 'kevents/kfresh', 'klog/2026-12'])
    await assertSucceeds(getDoc(doc(db, `${W}/${p}`)));
  await assertSucceeds(getDocs(collection(db, `${W}/items`)));
  await assertSucceeds(getDocs(collection(db, `${W}/kitchen`)));
});

// --- Снеки ---
test('снеки: viewer не создаёт, не меняет, не удаляет товар', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/items/i2`), item({ id: 'i2', name: 'Fanta' })));     // новый товар
  await assertFails(setDoc(doc(db, `${W}/items/i1`), item({ qty: 0 })));                      // перезаписать
  await assertFails(setDoc(doc(db, `${W}/items/i1`), { name: 'Hacked' }, { merge: true }));    // поменять одно поле
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { name: 'Hacked' }));
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { qty: 999 }));
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { cat: deleteField() }));
  await assertFails(deleteDoc(doc(db, `${W}/items/i1`)));
});
test('снеки: viewer не может «−1/+1» (increment) — ни вниз, ни вверх', async () => {
  const db = viewer();
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { qty: increment(-1) }));
  await assertFails(updateDoc(doc(db, `${W}/items/i1`), { qty: increment(1), upd: 2 }));
});
test('снеки: viewer не трогает фото товара', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/photos/i1`), { photo: 'data:x' }));
  await assertFails(setDoc(doc(db, `${W}/photos/i9`), pic));
  await assertFails(deleteDoc(doc(db, `${W}/photos/i1`)));
});
test('снеки: viewer не пишет историю и не отменяет (Undo) даже свежее событие', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/events/e2`), event({ id: 'e2' })));
  await assertFails(setDoc(doc(db, `${W}/events/e3`), { ...event({ id: 'e3' }), at: serverTimestamp() }));
  await assertFails(setDoc(doc(db, `${W}/events/old`), event({ id: 'old', t: NOW() - 3600e3, d: -100 })));
  await assertFails(deleteDoc(doc(db, `${W}/events/fresh`)));   // свежее: владелец может, viewer — нет
  await assertFails(deleteDoc(doc(db, `${W}/events/old`)));
  await assertFails(setDoc(doc(db, `${W}/log/2026-12`), { entries: [] }));
});

// --- Кухня ---
test('кухня: viewer не создаёт, не меняет, не удаляет продукт', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/kitchen/k2`), kitem({ id: 'k2', name: 'Eggs' })));
  await assertFails(setDoc(doc(db, `${W}/kitchen/k1`), kitem({ qty: 0 })));
  await assertFails(updateDoc(doc(db, `${W}/kitchen/k1`), { qty: increment(-1) }));
  await assertFails(updateDoc(doc(db, `${W}/kitchen/k1`), { name: 'Hacked' }));
  await assertFails(deleteDoc(doc(db, `${W}/kitchen/k1`)));
});
test('кухня: viewer не трогает холодильники и фото продуктов', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/fridges/f2`), { id: 'f2', name: 'Fridge 2', created: 1 }));
  await assertFails(updateDoc(doc(db, `${W}/fridges/f1`), { name: 'Renamed' }));
  await assertFails(deleteDoc(doc(db, `${W}/fridges/f1`)));
  await assertFails(setDoc(doc(db, `${W}/kphotos/k1`), { photo: 'data:x' }));
  await assertFails(deleteDoc(doc(db, `${W}/kphotos/k1`)));
});
test('кухня: viewer не пишет историю кухни и не отменяет её', async () => {
  const db = viewer();
  await assertFails(setDoc(doc(db, `${W}/kevents/ke2`), kevent({ id: 'ke2' })));
  await assertFails(deleteDoc(doc(db, `${W}/kevents/kfresh`)));
  await assertFails(setDoc(doc(db, `${W}/klog/2026-12`), { entries: [] }));
});

// --- Склад и команда ---
test('viewer не повышает себе роль, не меняет чужие роли и название склада', async () => {
  const db = viewer();
  await assertFails(updateDoc(doc(db, W), { [`members.${VIEWER}`]: 'editor' }));
  await assertFails(updateDoc(doc(db, W), { [`members.${VIEWER}`]: 'owner' }));
  await assertFails(updateDoc(doc(db, W), { [`members.${OWNER}`]: 'viewer' }));
  await assertFails(updateDoc(doc(db, W), { members: { [VIEWER]: 'owner' } }));
  await assertFails(updateDoc(doc(db, W), { name: 'Mine now' }));
  await assertFails(updateDoc(doc(db, W), { owner: VIEWER }));
  await assertFails(deleteDoc(doc(db, W)));
});
test('viewer не приглашает людей', async () => {
  const inv = { ws: OWNER, wsName: 'Snacks', email: 'eve@test.dev', role: 'editor', by: 'bob@test.dev', created: 1 };
  await assertFails(setDoc(doc(viewer(), `invites/${OWNER}:eve@test.dev`), inv));
});

// --- Контроль: то же самое владелец МОЖЕТ (значит, «нельзя» выше — из-за роли, а не из-за кривого теста) ---
test('контроль: владелец делает те же изменения успешно', async () => {
  const db = owner();
  await assertSucceeds(updateDoc(doc(db, `${W}/items/i1`), { qty: increment(-1), upd: 2 }));
  await assertSucceeds(updateDoc(doc(db, `${W}/kitchen/k1`), { qty: increment(-1), upd: 2 }));
  await assertSucceeds(setDoc(doc(db, `${W}/events/e2`), event({ id: 'e2' })));
  await assertSucceeds(deleteDoc(doc(db, `${W}/events/fresh`)));
  await assertSucceeds(setDoc(doc(db, `${W}/fridges/f2`), { id: 'f2', name: 'Fridge 2', created: 1 }));
  await assertSucceeds(updateDoc(doc(db, W), { name: 'Snacks 2' }));
});

// --- После всех попыток данные не изменились ---
test('после всех попыток viewer данные склада и кухни на месте', async () => {
  const db = viewer();
  const tries = [
    () => updateDoc(doc(db, `${W}/items/i1`), { qty: increment(-5) }),
    () => deleteDoc(doc(db, `${W}/items/i1`)),
    () => updateDoc(doc(db, `${W}/kitchen/k1`), { qty: 0 }),
    () => deleteDoc(doc(db, `${W}/fridges/f1`)),
  ];
  for (const t of tries) await assertFails(t());
  await env.withSecurityRulesDisabled(async c => {
    const r = c.firestore();
    const i = (await getDoc(doc(r, `${W}/items/i1`))).data();
    const k = (await getDoc(doc(r, `${W}/kitchen/k1`))).data();
    if (i.qty !== 10 || i.name !== 'Cola') throw new Error('товар изменился: ' + JSON.stringify(i));
    if (k.qty !== 5 || k.name !== 'Milk') throw new Error('продукт кухни изменился: ' + JSON.stringify(k));
    if (!(await getDoc(doc(r, `${W}/fridges/f1`))).exists()) throw new Error('холодильник удалён');
  });
});
