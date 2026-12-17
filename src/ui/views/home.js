// Вкладка «Home» (итерация 38): Главная из блоков. Список и порядок — src/ui/home/blocks.js.
// Один сломанный блок не ломает всю Главную: его просто не видно, а ошибка уходит в журнал (тихо, без попапа).
import { $ } from '../../core/utils.js';
import { report } from '../../core/errors.js';
import { BLOCKS } from '../home/blocks.js';

export function renderHome() {
  $('home').innerHTML = BLOCKS.map(b => {
    try { return b.render(); } catch (e) { report(e, { code: 'ERR-HOME-01', quiet: true }); return ''; }
  }).join('');
}
