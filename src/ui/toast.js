// Всплывашка внизу экрана, опционально с кнопкой «Undo».
import { $ } from '../core/utils.js';

let undoFn = null, timer = null;

export function toast(msg, undo) {
  $('tmsg').textContent = msg;
  undoFn = undo;
  $('tundo').style.display = undo ? '' : 'none';
  $('toast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(hideToast, 5000);
}
export const hideToast = () => $('toast').classList.remove('on');

export function initToast() {
  $('tundo').onclick = () => { if (undoFn) undoFn(); undoFn = null; hideToast(); };
}
