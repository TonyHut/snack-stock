// Событие истории -> облако (итерация 31): время сервера at, запасной путь без него.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addEvent, uploadEvents } from '../src/core/storage.js';
import { fresh } from './helpers.js';

const ev = { id: 'e1', t: 5, item: 'i1', name: 'Cola', d: -1, after: 9, k: 'out' };

test('событие уходит с просьбой «впиши время сервера в at», своё at не отправляем', async () => {
  const c = fresh(), opts = [];
  c.put = async (path, data, o) => { c.calls.push(['put', path, data]); opts.push(o); return true; };
  addEvent({ ...ev, at: 999 });
  await new Promise(r => setTimeout(r));
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0][2].at, undefined);
  assert.equal(opts[0].stamp, 'at');
});

test('база не приняла at (старые правила) — пишем ещё раз без него', async () => {
  const c = fresh(), opts = [];
  c.put = async (path, data, o) => { c.calls.push(['put', path, data]); opts.push(o); return !(o && o.stamp); };
  uploadEvents({ '1970-01': [ev] });
  await new Promise(r => setTimeout(r));
  assert.equal(c.calls.length, 2);
  assert.equal(opts[1], undefined);
});
