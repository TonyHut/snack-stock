// Круглая «+» внизу справа (итерация 37): на складе — новый товар, на кухне — новый продукт.
// Пока листаешь вниз, она уезжает за панель вкладок и не закрывает карточки; листнул вверх — вернулась.
import { $ } from '../core/utils.js';
import { nextFab } from '../modules/fx/scroll.js';

let pos = { y: 0, away: false };

// Вкладка сменилась: показать или спрятать кнопку и сказать, что она добавляет
export function setFab(view) {
  const f = $('fab'), kitchen = view === 'kitchen';
  f.classList.toggle('hide', view !== 'stock' && !kitchen);
  f.dataset.act = kitchen ? 'kadd' : 'add';
  f.setAttribute('aria-label', kitchen ? 'Add product' : 'Add item');
  pos = { y: 0, away: false };
  f.classList.remove('away');
}

export function initFab() {
  // passive: true — обещаем браузеру не отменять прокрутку, и он листает плавно, не дожидаясь нашего кода
  addEventListener('scroll', () => {
    pos = nextFab(pos, scrollY);
    $('fab').classList.toggle('away', pos.away);
  }, { passive: true });
}
