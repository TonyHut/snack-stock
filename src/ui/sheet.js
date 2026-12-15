// «Шторка» снизу экрана для редактирования + счётчик с кнопками −1/+1/+5/+10.
import { $ } from '../core/utils.js';

let refresher = null; // что обновить в открытой шторке, когда данные поменялись (Undo, облако)

export function openSheet(html) {
  refresher = null;
  delete $('sheet').dataset.for;
  $('sheet').onclick = null;
  $('sheet').innerHTML = html;
  $('sbg').style.display = 'block';
  requestAnimationFrame(() => $('sheet').classList.add('open'));
}
export function closeSheet() {
  $('sheet').classList.remove('open');
  $('sbg').style.display = 'none';
}
// Шторка может попросить обновлять себя при каждой перерисовке приложения
export function onSheetRefresh(fn) { refresher = fn; }
export function refreshSheet() { if (refresher && $('sheet').classList.contains('open')) refresher(); }
export function initSheet() { $('sbg').onclick = closeSheet; }

// p — префикс id элементов, чтобы на одной шторке не было конфликтов
export function counterHtml(p, label) {
  return `<div class="cnt"><div class="val" id="${p}Val">0</div><div class="lbl">${label}</div></div>
   <div class="taps"><button class="minus" data-step="-1">−1</button><button data-step="1">+1</button><button data-step="5">+5</button><button data-step="10">+10</button></div>
   <button class="reset" id="${p}Reset">Reset to 0</button>`;
}

// Оживляет счётчик. Возвращает функцию, которая отдаёт текущее значение.
export function wireCounter(p, start, onChange) {
  let v = start;
  const el = $(p + 'Val');
  const set = x => {
    v = Math.max(0, x);
    el.textContent = v;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    setTimeout(() => el.classList.remove('pop'), 120);
    onChange && onChange(v);
  };
  el.textContent = v;
  $('sheet').querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    set(v + (+b.dataset.step));
    try { navigator.vibrate && navigator.vibrate(8); } catch (e) { /* нет вибро */ }
  });
  $(p + 'Reset').onclick = () => set(0);
  return () => v;
}
