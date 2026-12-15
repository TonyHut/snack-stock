// Журнал ошибок: каждая ошибка из ядра (core/errors.js) -> место в коде -> телефон -> облако.
// Журналы подключаются снаружи (провайдеры), поэтому облако можно поменять (Firebase -> Sentry), не трогая это.
import { onReport } from '../../core/errors.js';
import { firstFrame, lookup } from './where.js';

const MAX_CLOUD = 20; // не больше стольких записей в облако за один запуск (на случай ошибки «по кругу»)

// local — журнал телефона; loadMap() -> Promise<таблица errmap>; device — { ua, ver }; pageUrl — адрес страницы
export function createJournal({ local, loadMap, device, pageUrl }) {
  let cloud = null, sentNow = 0;
  const listeners = [];

  // Найти файл:строку (один раз на запись). Ошибка таблицы -> просто без места.
  function locate(rec) {
    if (!rec.whereP) {
      Object.defineProperty(rec, 'whereP', { enumerable: false, value: loadMap()
        .then(t => { rec.where = rec.where || lookup(t, firstFrame(rec.stack, pageUrl)); return rec.where; })
        .catch(() => rec.where) });
    }
    return rec.whereP;
  }

  async function send(recs) {
    if (!cloud) return;
    const ok = [];
    for (const r of recs) {
      if (sentNow >= MAX_CLOUD) break;
      sentNow++;
      try { await cloud.add(r); ok.push(r.id); } catch (e) { console.warn('error log failed', e); break; }
    }
    if (ok.length) local.markSent(ok);
  }

  onReport(async rec => {
    Object.assign(rec, device);
    await locate(rec);
    local.add(rec);
    await send([rec]);
    for (const fn of listeners) fn();
  });

  return {
    locate,
    // Подключить облачный журнал (null — отключить). Ошибки, что были до входа, досылаются.
    attachCloud(c) { cloud = c; if (c) send(local.unsent().reverse()); },
    // Последние ошибки: облако (если есть и доступно) + то, что ещё не ушло с телефона. Новые сверху.
    async list() {
      const mine = await local.list();
      let remote = [];
      if (cloud) try { remote = await cloud.list(); } catch (e) { remote = null; }
      const all = new Map();
      for (const r of [...(remote || []), ...mine]) if (!all.has(r.id)) all.set(r.id, r);
      return { items: [...all.values()].sort((a, b) => b.t - a.t), cloudOk: !!cloud && remote !== null };
    },
    async clear() { local.clear(); if (cloud) await cloud.clear(); },
    onChange(fn) { listeners.push(fn); },
  };
}
