// Применяет тему к странице: <html data-skin="bright"> + цвет статус-бара.
// Сами цвета и формы — в CSS: src/styles/themes/<id>.css ловит :root[data-skin=<id>].
import { THEMES, loadTheme, saveTheme } from '../modules/theme/theme.js';

let current = loadTheme();
export const currentTheme = () => current;

function apply(t) {
  document.documentElement.dataset.skin = t.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.bar;
}

export function setTheme(id) {
  current = saveTheme(id);
  apply(current);
  renderThemePicker();
}

// Карточка выбора темы в More: по кнопке-превью на каждую тему
export function renderThemePicker() {
  const box = document.getElementById('themes');
  if (!box) return;
  box.innerHTML = THEMES.map(t => `<button class="th${t.id === current.id ? ' on' : ''}" data-skin-pick="${t.id}" aria-pressed="${t.id === current.id}">
      <span class="th-prev" data-prev="${t.id}"><i></i><i></i><i></i></span>
      <b>${t.name}</b><small>${t.hint}</small></button>`).join('');
}

export function initTheme() {
  apply(current);
  renderThemePicker();
  document.getElementById('themes')?.addEventListener('click', e => {
    const b = e.target.closest('[data-skin-pick]');
    if (b) setTheme(b.dataset.skinPick);
  });
}
