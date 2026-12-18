// Провайдер: данные на телефоне в IndexedDB (итерация 41). Тот же интерфейс, что у local.js и memory.js:
// load() -> данные, save(данные). Разница одна: load() возвращает Promise (IndexedDB отвечает не мгновенно).
// Раскладка записей (name = 'v1' для склада, 'kitchen' для кухни):
//   <name>/items    товары без фото (маленькие: пишутся при каждом +/−)
//   <name>/pic/<id> фото товара { photo, cut } — пишется, только когда фото поменялось
//   <name>/logs, <name>/fridges — остальные поля целиком
//   <name>/meta     { v, from, at } — когда переехали сюда; нет meta = переезда ещё не было
// Первый запуск: берём данные из старого хранилища (legacy — localStorage) и копируем сюда. Старый ключ не трогаем:
// он остаётся запасной копией на время проверки (удалим в одной из следующих итераций).
// kv — хранилище «ключ → значение» (providers/storage/idb.js; в тестах — Map в памяти).
import { splitPhoto } from '../../modules/photo/split.js';

export function createDeviceStorage({ kv, name, fields, legacy = null, onFail = () => {} }) {
  const key = f => `${name}/${f}`;
  const PIC = `${name}/pic/`;
  let saved = new Map(); // id -> { photo, cut }: фото, которые уже лежат в базе (чтобы не переписывать их каждый раз)
  let latest = null, busy = false, again = false;

  // Что записать: товары без фото, фото — только новые/изменённые, удалённые фото — стереть
  function plan(data) {
    const puts = [], dels = [], pics = new Map();
    for (const f of fields) {
      if (f !== 'items') { puts.push([key(f), data[f] || {}]); continue; }
      const items = {};
      for (const [id, it] of Object.entries(data.items || {})) {
        if (!it) continue;
        const { item, pic } = splitPhoto(it);
        items[id] = item;
        if (!pic) continue;
        pics.set(id, pic);
        const was = saved.get(id);
        if (!was || was.photo !== pic.photo || was.cut !== pic.cut) puts.push([PIC + id, pic]);
      }
      for (const id of saved.keys()) if (!pics.has(id)) dels.push(PIC + id);
      puts.push([key('items'), items]);
    }
    return { puts, dels, pics };
  }

  async function writeNow(data, meta) {
    const { puts, dels, pics } = plan(data);
    if (meta) puts.push([key('meta'), meta]);
    await kv.write(puts, dels);
    saved = pics; // только после удачной записи: иначе в следующий раз фото запишутся снова
  }

  // Запись идёт — новые save() не ставим в очередь по одному, а запоминаем последнее и пишем его одним разом после.
  async function flush() {
    busy = true;
    try { do { again = false; await writeNow(latest); } while (again); }
    catch (e) { onFail(e); }
    finally { busy = false; }
  }

  return {
    where: 'device',
    async load() {
      const all = await kv.read(name + '/');
      if (!all.has(key('meta'))) {
        // Переезд: данные из старого хранилища -> сюда, одной транзакцией вместе с meta
        const data = legacy ? legacy.load() : Object.fromEntries(fields.map(f => [f, {}]));
        try { await writeNow(data, { v: 1, from: legacy ? 'localStorage' : 'empty', at: Date.now() }); }
        catch (e) { onFail(e); } // не вышло — работаем с данными из старого хранилища, переезд повторится при следующем запуске
        return data;
      }
      const pics = new Map();
      for (const [k, v] of all) if (k.startsWith(PIC) && v && v.photo) pics.set(k.slice(PIC.length), v);
      saved = pics;
      const data = Object.fromEntries(fields.map(f => [f, all.get(key(f)) || {}]));
      if (data.items) {
        const items = {};
        for (const [id, it] of Object.entries(data.items)) {
          const p = pics.get(id);
          items[id] = p ? { ...it, photo: p.photo, cut: !!p.cut } : it;
        }
        data.items = items;
      }
      return data;
    },
    save(data) {
      latest = data;
      if (busy) { again = true; return; }
      flush();
    },
    // Дождаться, пока всё записано (для тестов и перед перезагрузкой страницы)
    async idle() { while (busy) await new Promise(r => setTimeout(r, 5)); },
  };
}
