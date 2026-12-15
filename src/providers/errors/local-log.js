// Журнал ошибок на телефоне: последние 30 записей в localStorage (ключ snackstock.errors).
// persist = false (демо) — только в памяти, на телефон ничего не пишется.
// Интерфейс журнала (как у firestore-log.js): add(rec), list() -> Promise<[rec]>, clear().
// Плюс для телефона: unsent() и markSent(ids) — что ещё не ушло в облако.
const KEY = 'snackstock.errors';
const MAX = 30;

export function createLocalErrorLog({ persist = true } = {}) {
  let recs = [];
  if (persist) try { recs = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { recs = []; }
  const save = () => { if (persist) try { localStorage.setItem(KEY, JSON.stringify(recs)); } catch (e) { /* место кончилось */ } };
  return {
    add(rec) { recs = [rec, ...recs.filter(r => r.id !== rec.id)].slice(0, MAX); save(); },
    list: async () => recs.slice(),
    clear() { recs = []; save(); },
    unsent: () => recs.filter(r => !r.sent),
    markSent(ids) { for (const r of recs) if (ids.includes(r.id)) r.sent = true; save(); },
  };
}
