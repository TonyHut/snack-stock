// Провайдер: отметки «уже сделано на этом телефоне» (например, перенос старой истории в облако).
// Хранятся в localStorage, по одной на ключ. Нет localStorage — считаем, что не сделано (повтор безопасен).
const PREFIX = 'snackstock.done.';
export const isDone = key => { try { return localStorage.getItem(PREFIX + key) === '1'; } catch (e) { return false; } };
export const markDone = key => { try { localStorage.setItem(PREFIX + key, '1'); } catch (e) { /* место кончилось */ } };

// Какой склад сейчас лежит на телефоне (итерация 27): при входе в другой — данные телефона меняются на его.
const WS_KEY = 'snackstock.ws';
export const getLocalWs = () => { try { return localStorage.getItem(WS_KEY); } catch (e) { return null; } };
export const setLocalWs = id => { try { if (id) localStorage.setItem(WS_KEY, id); else localStorage.removeItem(WS_KEY); } catch (e) { /* ничего */ } };

// Метка истории (итерация 31): самое позднее время сервера (at), до которого история этого склада уже на телефоне.
const MARK = 'snackstock.seen.';
export const getMark = key => { try { return +localStorage.getItem(MARK + key) || 0; } catch (e) { return 0; } };
export const setMark = (key, t) => { try { localStorage.setItem(MARK + key, String(t)); } catch (e) { /* ничего */ } };
// Забыть все метки (итерация 41): история на телефоне не сохранилась -> при следующем запуске скачать её из облака целиком,
// иначе в ней осталась бы дыра (метка ушла вперёд, а сами события на телефон не записались)
export const clearMarks = () => {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    for (const k of keys) if (k && k.startsWith(MARK)) localStorage.removeItem(k);
  } catch (e) { /* ничего */ }
};
