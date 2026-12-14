// Всплывашка внизу экрана, опционально с кнопкой «Undo».
import { $ } from '../core/utils.js';

let undoFn = null, timer = null;

// undo — что сделать по кнопке; label — подпись кнопки (по умолчанию Undo)
export function toast(msg, undo, label = 'Undo', ms = 5000) {
  $('tmsg').textContent = msg;
  $('tundo').textContent = label;
  undoFn = undo;
  $('tundo').style.display = undo ? '' : 'none';
  $('toast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(hideToast, ms);
}
export const hideToast = () => $('toast').classList.remove('on');

export function initToast() {
  $('tundo').onclick = () => { if (undoFn) undoFn(); undoFn = null; hideToast(); };
}
