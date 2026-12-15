// Модуль «тема оформления»: список тем и выбранная тема. Без HTML.
// Тема — это только внешний вид: цвета и форма. Данные склада (snackstock.v1) она не трогает.
// Добавить тему = новая запись здесь + файл src/styles/themes/<id>.css. Убрать — наоборот.

import { DEMO } from '../../core/demo.js';

const KEY = 'snackstock.theme'; // отдельный ключ, только этот телефон

// bar — цвет полосы браузера/статус-бара (meta theme-color), confetti — цвета конфетти.
export const THEMES = [
  { id: 'classic', name: 'Classic', hint: 'Olive panel, as before', bar: '#7B9268',
    confetti: ['#F2F098', '#7B9268', '#9CB687', '#FBF9CA', '#e8a33d', '#d9573f'] },
  { id: 'bright', name: 'Bright', hint: 'Candy colours, bold cards', bar: '#FF5A36',
    confetti: ['#FF5A36', '#FFD23F', '#3BCEAC', '#7B5CFF', '#FF8FB1', '#1B1B1F'] },
  { id: 'minimal', name: 'Minimal', hint: 'White, calm, only what matters', bar: '#FFFFFF',
    confetti: ['#111111', '#8A8A8A', '#D4D4D4', '#E5484D'] },
];
export const DEFAULT_THEME = 'classic';

// find(...) ?? THEMES[0]: неизвестный id (например, тему удалили) -> тема по умолчанию, без ошибок
export const themeById = id => THEMES.find(t => t.id === id) ?? THEMES.find(t => t.id === DEFAULT_THEME);

export function loadTheme() {
  try { return themeById(localStorage.getItem(KEY)); } catch (e) { return themeById(DEFAULT_THEME); }
}

export function saveTheme(id) {
  const t = themeById(id);
  if (DEMO) return t; // в демо тему можно посмотреть, но она не запоминается
  try { localStorage.setItem(KEY, t.id); } catch (e) { /* место кончилось — тема просто не запомнится */ }
  return t;
}
