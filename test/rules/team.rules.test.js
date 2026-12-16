// Тесты правил команды (итерация 27): приглашения по email, вступление, роли, выход. Запуск: npm run test:rules
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, collection, query, where, getDocs } from 'firebase/firestore';

let env;
const W = 'workspaces/alice';
const BOB = 'bob@test.dev';
const owner = () => env.authenticatedContext('alice', { email: 'alice@test.dev', email_verified: true }).firestore();
const bob = (verified = true) => env.authenticatedContext('bob', { email: BOB, email_verified: verified }).firestore();
const eve = () => env.authenticatedContext('eve', { email: 'eve@test.dev', email_verified: true }).firestore();
const invite = (x = {}) => ({ ws: 'alice', wsName: 'Snacks', email: BOB, role: 'editor', by: 'alice@test.dev', created: 1, ...x });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-snack-stock',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), W),
    { name: 'Snacks', owner: 'alice', members: { alice: 'owner' }, names: { alice: 'alice@test.dev' } }));
});
const seedInvite = (x) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), `invites/alice:${BOB}`), invite(x)));
const join = (db, role = 'editor') => updateDoc(doc(db, W), { [`members.bob`]: role, [`names.bob`]: BOB });

test('приглашение создаёт только владелец, правильного вида', async () => {
  await assertSucceeds(setDoc(doc(owner(), `invites/alice:${BOB}`), invite()));
  await assertFails(setDoc(doc(eve(), `invites/alice:${BOB}`), invite()));
  await assertFails(setDoc(doc(owner(), `invites/alice:${BOB}`), invite({ role: 'owner' })));
  await assertFails(setDoc(doc(owner(), 'invites/alice:Bob@Test.dev'), invite({ email: 'Bob@Test.dev' })));
  await assertFails(setDoc(doc(owner(), 'invites/wrong-id'), invite()));
});

test('приглашённый видит свои приглашения (запросом по email), чужие — нет', async () => {
  await seedInvite();
  await assertSucceeds(getDocs(query(collection(bob(), 'invites'), where('email', '==', BOB))));
  await assertFails(getDocs(query(collection(eve(), 'invites'), where('email', '==', BOB))));
  await assertFails(getDoc(doc(bob(false), `invites/alice:${BOB}`))); // email не подтверждён
});

test('владелец видит приглашения своего склада', async () => {
  await seedInvite();
  await assertSucceeds(getDocs(query(collection(owner(), 'invites'), where('ws', '==', 'alice'))));
});

test('вступить: можно с ролью из приглашения; без приглашения, с чужой ролью или без подтверждения — нельзя', async () => {
  await assertFails(join(bob()));                 // приглашения нет
  await seedInvite({ role: 'viewer' });
  await assertFails(join(bob(), 'editor'));       // роль не та
  await assertFails(join(bob(false), 'viewer'));  // email не подтверждён
  await assertSucceeds(join(bob(), 'viewer'));
  await assertSucceeds(getDoc(doc(bob(), W)));
  await assertSucceeds(deleteDoc(doc(bob(), `invites/alice:${BOB}`))); // убрал своё приглашение
});

test('вступая, нельзя тронуть других участников', async () => {
  await seedInvite();
  await assertFails(updateDoc(doc(bob(), W), { 'members.bob': 'editor', 'names.bob': BOB, 'members.alice': 'viewer' }));
  await assertFails(updateDoc(doc(bob(), W), { 'members.bob': 'editor', 'names.bob': BOB, name: 'Mine' }));
});

test('editor меняет товары, viewer — нет; роли меняет только владелец', async () => {
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), W), { 'members.bob': 'viewer', 'members.eve': 'editor' }));
  const item = { id: 'i1', name: 'Cola', qty: 1 };
  await assertSucceeds(setDoc(doc(eve(), `${W}/items/i1`), item));
  await assertFails(setDoc(doc(bob(), `${W}/items/i1`), item));
  await assertFails(updateDoc(doc(eve(), W), { 'members.bob': 'editor' }));
  await assertSucceeds(updateDoc(doc(owner(), W), { 'members.bob': 'editor' }));
  await assertFails(updateDoc(doc(owner(), W), { 'members.alice': 'editor' })); // владелец остаётся владельцем
  await assertFails(updateDoc(doc(owner(), W), { 'members.bob': 'boss' }));
  await assertSucceeds(updateDoc(doc(owner(), W), { 'members.eve': deleteField(), 'names.eve': deleteField() })); // убрать
});

test('участник уходит сам; владелец так не может', async () => {
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), W), { 'members.bob': 'editor', 'names.bob': BOB }));
  await assertSucceeds(updateDoc(doc(bob(), W), { 'members.bob': deleteField(), 'names.bob': deleteField() }));
  await assertFails(getDoc(doc(bob(), `${W}/items/x`)));
});

test('журнал ошибок: editor пишет в склад владельца, читает только владелец', async () => {
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), W), { 'members.bob': 'editor' }));
  const err = { id: 'r1', t: 1, code: 'ERR-JS-01', msg: 'x', tech: '', stack: '', where: '', screen: 'stock', user: BOB, uid: 'bob', ua: '', ver: '' };
  await assertSucceeds(setDoc(doc(bob(), `${W}/errors/r1`), err));
  await assertFails(getDoc(doc(bob(), `${W}/errors/r1`)));
  await assertSucceeds(getDoc(doc(owner(), `${W}/errors/r1`)));
});

test('users/{uid}: только свой', async () => {
  await assertSucceeds(setDoc(doc(bob(), 'users/bob'), { current: 'alice', spaces: { alice: 'Snacks' } }));
  await assertFails(setDoc(doc(bob(), 'users/eve'), { current: 'x', spaces: {} }));
  await assertFails(getDoc(doc(eve(), 'users/bob')));
});
