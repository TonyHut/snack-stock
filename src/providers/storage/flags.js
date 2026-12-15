// Провайдер: отметки «уже сделано на этом телефоне» (например, перенос старой истории в облако).
// Хранятся в localStorage, по одной на ключ. Нет localStorage — считаем, что не сделано (повтор безопасен).
const PREFIX = 'snackstock.done.';
export const isDone = key => { try { return localStorage.getItem(PREFIX + key) === '1'; } catch (e) { return false; } };
export const markDone = key => { try { localStorage.setItem(PREFIX + key, '1'); } catch (e) { /* место кончилось */ } };
