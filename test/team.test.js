// Команда: роли, email, список участников, кто изменил (src/modules/team/team.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { state } from '../src/core/state.js';
import { fresh } from './helpers.js';
import { canEdit, myRole, canEditNow, isOwnerNow, normalizeEmail, validEmail, membersList, actor } from '../src/modules/team/team.js';
import { changeQty } from '../src/modules/inventory/inventory.js';

test('роли: owner и editor меняют, viewer — нет; без склада — сам себе владелец', () => {
  assert.deepEqual(['owner', 'editor', 'viewer'].map(canEdit), [true, true, false]);
  state.ws = null;
  assert.equal(myRole(), 'owner');
  state.ws = { role: 'viewer' };
  assert.equal(canEditNow(), false);
  assert.equal(isOwnerNow(), false);
  state.ws = null;
});

test('итерация 36: роль ещё не пришла из базы — «только смотрит», а не владелец', () => {
  state.ws = { id: 'alice', role: '' };   // чужой склад открыт, роль ещё грузится
  assert.equal(myRole(), 'viewer');
  assert.equal(canEditNow(), false);
  assert.equal(isOwnerNow(), false);
  state.ws = { id: 'me', role: 'owner' }; // свой склад — роль известна сразу
  assert.equal(canEditNow(), true);
  state.ws = null;
});

test('email: пробелы и регистр не важны', () => {
  assert.equal(normalizeEmail('  Bob@Test.DEV '), 'bob@test.dev');
  assert.equal(validEmail('bob@test.dev'), true);
  assert.equal(validEmail('bob@'), false);
  assert.equal(validEmail('bob test@x.dev'), false);
});

test('membersList: владелец первым, дальше по email', () => {
  const ws = { members: { u2: 'viewer', u1: 'owner', u3: 'editor' }, names: { u1: 'z@x.dev', u2: 'b@x.dev', u3: 'a@x.dev' } };
  assert.deepEqual(membersList(ws).map(m => m.uid), ['u1', 'u3', 'u2']);
  assert.equal(membersList({ members: { u9: 'editor' } })[0].email, 'unknown');
});

test('склад: в истории — кто изменил', () => {
  const cloud = fresh({ items: { i1: { id: 'i1', name: 'Cola', qty: 5 } }, user: { uid: 'u2', email: 'bob@test.dev' } });
  assert.deepEqual(actor(), { uid: 'u2', name: 'bob' });
  changeQty('i1', -1);
  assert.deepEqual(cloud.find('put', 'events/')[0][2].by, { uid: 'u2', name: 'bob' });
  state.user = null;
});
