// Кнопки −/+ вокруг количества в списках закупки (итерация 40): вкладка Order и список покупок кухни.
// Что делает шаг — stepLine в src/modules/order/order.js (без DOM, с тестами). Здесь только кнопки.
import { esc } from '../core/utils.js';
import { stepLine } from '../modules/order/order.js';

// Поле количества с кнопками по бокам. В поле по-прежнему можно вписать число руками.
export const qtyStepHtml = (id, n) => `<div class="ostep">`
  + `<button type="button" class="ost" data-ostep="${esc(id)}" data-d="-1" aria-label="Less">−</button>`
  + `<input class="num" type="number" inputmode="numeric" min="1" value="${n > 0 ? esc(n) : ''}" data-on="${esc(id)}" aria-label="Amount">`
  + `<button type="button" class="ost plus" data-ostep="${esc(id)}" data-d="1" aria-label="More">+</button></div>`;

// root — где лежат строки .ord; lineOf(id) — строка заказа { on, n }; done() — пересчитать текст/фото.
// Список не перерисовываем целиком: меняем только эту строку — ничего не прыгает, можно жать быстро.
export function onQtyStep(root, lineOf, done) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-ostep]');
    if (!b) return;
    const line = lineOf(b.dataset.ostep);
    Object.assign(line, stepLine(line, +b.dataset.d));
    const row = b.closest('.ord');
    row.querySelector('.num').value = line.n > 0 ? line.n : '';
    row.querySelector('[data-oc]').checked = line.on;
    row.classList.toggle('on', line.on);
    done();
  });
}
