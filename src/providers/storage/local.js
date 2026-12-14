// Провайдер: хранение в браузере (localStorage). Работает везде, без интернета.
// Интерфейс любого локального провайдера: load() -> { items, logs }, save(state).
import { STORAGE_KEY } from '../../core/config.js';

export function createLocalStorage(key = STORAGE_KEY) {
  return {
    load() {
      try {
        const s = JSON.parse(localStorage.getItem(key) || '{}');
        return { items: s.items || {}, logs: s.logs || {} };
      } catch (e) { return { items: {}, logs: {} }; }
    },
    save({ items, logs }) {
      try { localStorage.setItem(key, JSON.stringify({ items, logs })); } catch (e) { /* место кончилось — молча */ }
    },
  };
}
