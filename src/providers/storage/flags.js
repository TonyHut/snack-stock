// Провайдер: отметки «уже сделано на этом телефоне» (например, перенос старой истории в облако).
// Хранятся в localStorage, по одной на ключ. Нет localStorage — считаем, что не сделано (повтор безопасен).
const PREFIX = 'snackstock.done.';
export const isDone = key => { try { return localStorage.getItem(PREFIX + key) === '1'; } catch (e) { return false; } };
export const markDone = key => { try { localStorage.setItem(PREFIX + key, '1'); } catch (e) { /* место кончилось */ } };

// Какой склад сейчас лежит на телефоне (итерация 27): при входе в другой — данные телефона меняются на его.
const WS_KEY = 'snackstock.ws';
export const getLocalWs = () => { try { return localStorage.getItem(WS_KEY); } catch (e) { return null; } };
export const setLocalWs = id => { try { if (id) localStorage.setItem(WS_KEY, id); else localStorage.removeItem(WS_KEY); } catch (e) { /* ничего */ } };
