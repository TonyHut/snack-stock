// Значок аккаунта в правом верхнем углу шапки (как в большинстве мобильных приложений).
// Вошёл: кружок с первой буквой email + точка: зелёная = онлайн, серая = офлайн (изменения досинхронизируются).
// Не вошёл: контурная иконка человека. Нажатие открывает вкладку More с карточкой Account.
// Скрыт, если вход не используется (нет Firebase или приложение открыто как артефакт Claude).
import { $, esc } from '../core/utils.js';
import { state } from '../core/state.js';
import { isFirebaseConfigured } from '../providers/firebase/app.js';

const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>';

export function renderBadge() {
  const b = $('me');
  const on = isFirebaseConfigured() && state.mode !== 'claude' && state.authReady;
  b.classList.toggle('hide', !on);
  if (!on) return;
  const u = state.user;
  b.classList.toggle('signed', !!u);
  b.classList.toggle('offline', !!u && !state.online);
  if (u) {
    const letter = (u.email || '?').trim().charAt(0).toUpperCase();
    b.innerHTML = `<span class="av" aria-hidden="true">${esc(letter)}</span><span class="dot" aria-hidden="true"></span>`;
    b.setAttribute('aria-label', `Signed in as ${u.email}. ${state.online ? 'Synced online' : 'Offline, changes will sync later'}. Open account`);
  } else {
    b.innerHTML = PERSON;
    b.setAttribute('aria-label', 'Not signed in. Sign in');
  }
  b.title = b.getAttribute('aria-label');
}
