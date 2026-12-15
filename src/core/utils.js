// Маленькие помощники без зависимостей. Используются во всех модулях.
export const $ = id => document.getElementById(id);

// Экранирование текста перед вставкой в HTML (защита от «сломанной» разметки и XSS)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pad = n => String(n).padStart(2, '0');
export const monthKey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };

// Есть ли у товара фото, которое можно показать: снимок (data URL) или фото примера из папки demo/ (PNG без фона) (демо-режим).
// Другие адреса не показываем: картинка с чужого сайта могла бы «следить» за тем, кто открыл приложение.
export const hasPhoto = it => !!it.photo && (String(it.photo).startsWith('data:image/') || /^demo\/[\w-]+\.png$/.test(it.photo));
