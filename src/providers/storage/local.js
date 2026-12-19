// Провайдер: хранение в браузере (localStorage). Работает везде, без интернета.
// С итерации 41 это запасной вариант и «старое хранилище», из которого данные один раз переезжают в IndexedDB
// (providers/storage/device.js). Сам по себе остаётся там, где IndexedDB нет (например, внутри артефакта Claude).
// Интерфейс любого локального провайдера: load() -> { items, logs }, save(state).
// fields — какие части данных хранить под этим ключом (у кухни ещё и fridges).
// onFail(ошибка) — запись не прошла (обычно кончилось место: у localStorage всего ~5 МБ на сайт).
// Раньше такая ошибка молча терялась; теперь main.js показывает её и пишет в журнал.
import { STORAGE_KEY } from '../../core/config.js';

export function createLocalStorage(key = STORAGE_KEY, fields = ['items', 'logs'], { onFail = () => {} } = {}) {
  const empty = () => Object.fromEntries(fields.map(f => [f, {}]));
  return {
    where: 'local',
    load() {
      try {
        const s = JSON.parse(localStorage.getItem(key) || '{}');
        return Object.fromEntries(fields.map(f => [f, s[f] || {}]));
      } catch (e) { return empty(); }
    },
    save(data) {
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(fields.map(f => [f, data[f]])))); }
      catch (e) { onFail(e); }
    },
  };
}

// Сколько занято в localStorage этого сайта (все ключи, не только наши данные). Символов ≈ байт.
export function localBoxSize() {
  let n = 0;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } }
  catch (e) { /* нет доступа — 0 */ }
  return n;
}
