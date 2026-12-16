// Событие истории -> облако (итерация 31): время сервера at, запасной путь без него.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveItem, uploadEvents } from '../src/core/storage.js';
import { fresh } from './helpers.js';

const ev = { id: 'e1', t: 5, item: 'i1', name: 'Cola', d: -1, after: 9, k: 'out' };

test('−1: остаток и событие одним пакетом, событие с просьбой «впиши время сервера», своё at не отправляем', () => {
  const c = fresh({ items: { i1: { id: 'i1', name: 'Cola', qty: 10 } } });
  moveItem({ id: 'i1', name: 'Cola', qty: 9 }, -1, false, { ...ev, at: 999 });
  const [b] = c.find('batch', '');
  assert.equal(b[1], 'items/i1 + events/e1');
  assert.deepEqual(b[2][0].inc, { qty: -1 });
  assert.equal(b[2][1].stamp, 'at');
  assert.equal(b[2][1].set.at, undefined);
});

test('база не приняла at (старые правила) — пишем ещё раз без него', async () => {
  const c = fresh(), opts = [];
  c.put = async (path, data, o) => { c.calls.push(['put', path, data]); opts.push(o); return !(o && o.stamp); };
  uploadEvents({ '1970-01': [ev] });
  await new Promise(r => setTimeout(r));
  assert.equal(c.calls.length, 2);
  assert.equal(opts[1], undefined);
});
