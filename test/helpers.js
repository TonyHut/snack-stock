// Общие помощники для тестов: «ненастоящее» облако и чистое состояние перед каждым тестом.
import { initStorage, initKitchenStorage, attachCloud } from '../src/core/storage.js';
import { createMemoryStorage } from '../src/providers/storage/memory.js';
import { state } from '../src/core/state.js';

// Облако, которое ничего не отправляет, а только записывает, что его попросили: calls = [['put', путь, данные], …]
export function fakeCloud() {
  const calls = [];
  return {
    calls,
    put: (path, data) => calls.push(['put', path, data]),
    patch: (path, fields, inc) => calls.push(['patch', path, fields, inc]),
    find: (op, prefix) => calls.filter(c => c[0] === op && c[1].startsWith(prefix)),
  };
}

// Начать с чистого листа: склад и кухня из этих данных, облако — ненастоящее. Возвращает облако.
export function fresh({ items = {}, logs = {}, kitchen = { fridges: {}, items: {}, logs: {} }, user = null } = {}) {
  initStorage(createMemoryStorage({ items: structuredClone(items), logs: structuredClone(logs) }));
  initKitchenStorage(createMemoryStorage(structuredClone(kitchen)));
  state.user = user;
  const cloud = fakeCloud();
  attachCloud(cloud);
  return cloud;
}

export const day = s => new Date(s).getTime();
