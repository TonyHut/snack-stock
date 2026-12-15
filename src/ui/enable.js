// Включить / выключить кнопку или ссылку-кнопку (<a class="btn">).
// У ссылки нет атрибута disabled, поэтому выключаем сами: класс .off (серая, не нажимается — см. app.css)
// и aria-disabled для экранного диктора. Нажатие на выключенную всё равно гасим (guardOff).
export function setEnabled(el, on) {
  el.classList.toggle('off', !on);
  el.setAttribute('aria-disabled', on ? 'false' : 'true');
  if ('disabled' in el) el.disabled = !on;
  el.tabIndex = on ? 0 : -1;
}

// Один раз на кнопку: нажатие на выключенную ничего не делает (на случай, если pointer-events не сработал)
export function guardOff(el) {
  el.addEventListener('click', e => { if (el.classList.contains('off')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
