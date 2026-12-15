// Провайдер: хранение в браузере (localStorage). Работает везде, без интернета.
// Интерфейс любого локального провайдера: load() -> { items, logs }, save(state).
// fields — какие части данных хранить под этим ключом (у кухни ещё и fridges).
import { STORAGE_KEY } from '../../core/config.js';

export function createLocalStorage(key = STORAGE_KEY, fields = ['items', 'logs']) {
  const empty = () => Object.fromEntries(fields.map(f => [f, {}]));
  return {
    load() {
      try {
        const s = JSON.parse(localStorage.getItem(key) || '{}');
        return Object.fromEntries(fields.map(f => [f, s[f] || {}]));
      } catch (e) { return empty(); }
    },
    save(data) {
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(fields.map(f => [f, data[f]])))); } catch (e) { /* место кончилось — молча */ }
    },
  };
}
