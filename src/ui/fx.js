// «Живые» эффекты интерфейса: прыжок цифры, конфетти, волна карточек.
// Все через Web Animations API (element.animate): без библиотек и без лишних CSS-классов.
// Если в телефоне включено «Уменьшить движение» — эффекты молча выключаются.
import { makeParticles, stepParticle, fade } from '../modules/fx/confetti.js';
import { currentTheme } from './theme.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Цифра количества подпрыгивает и мигает зелёным (+) или красным (−) — везде, где она видна:
// на карточке склада и в шторке товара (все такие места помечены data-qty="<id товара>").
// Вызываем ПОСЛЕ render(): карточка уже новая, ищем её элементы по id товара.
export function bumpCount(id, delta) {
  if (calm()) return;
  const color = delta > 0 ? 'var(--green)' : 'var(--red)';
  document.querySelectorAll(`[data-qty="${CSS.escape(id)}"]`).forEach(q => {
    q.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-6px) scale(1.35)', color, offset: 0.35 },
      { transform: 'translateY(0) scale(1)', color, offset: 0.7 },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: 520, easing: 'ease-out' });
  });
}

// Карточки склада (и кухни) появляются волной: каждая чуть позже соседки.
// Итерация 10: плавнее — мягкая кривая без «перелёта», дольше и с меньшим сдвигом;
// анимируем только opacity и transform: их браузер рисует на видеокарте, без дёрганий.
// Если во время волны список перерисовался (пришли данные из облака), новые карточки
// подхватывают волну с того же места: отрицательная задержка = «анимация уже идёт столько-то мс».
const SMOOTH = 'cubic-bezier(.22,1,.36,1)'; // быстро стартует и очень мягко «приземляется»
const WAVE = { cards: 24, step: 35, dur: 560 };
const WAVE_MS = WAVE.cards * WAVE.step + WAVE.dur;
let waveT0 = -Infinity;
export function waveIn({ resume = false } = {}) {
  const root = document.querySelector('main section:not(.hide) .list'); // склад или кухня — что открыто
  if (calm() || !root) return;
  if (!resume) waveT0 = performance.now();
  const passed = performance.now() - waveT0;
  if (passed > WAVE_MS) return;
  [...root.querySelectorAll('.gc')].slice(0, WAVE.cards).forEach((el, i) => {
    el.animate([
      { opacity: 0, transform: 'translateY(8px) scale(.985)' },
      { opacity: 1, transform: 'none' },
    ], { duration: WAVE.dur, delay: i * WAVE.step - passed, easing: SMOOTH, fill: 'backwards' });
  });
}

// Конфетти из точки (x, y) экрана. Холст поверх всего, клики проходят сквозь него.
export function confetti(x = innerWidth / 2, y = innerHeight * 0.75, n = 90) {
  if (calm()) return;
  const cv = document.createElement('canvas');
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:40';
  document.body.append(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  let parts = makeParticles(n, x, y, currentTheme().confetti);
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => stepParticle(p, dt));
    for (const p of parts) {
      ctx.save();
      ctx.globalAlpha = fade(p);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

// Конфетти из середины элемента (например, кнопки), а если его не видно — снизу экрана
export function confettiFrom(el) {
  const r = el && el.getBoundingClientRect();
  const visible = r && r.width && r.top > innerHeight * 0.15 && r.bottom < innerHeight;
  if (visible) confetti(r.left + r.width / 2, r.top + r.height / 2);
  else confetti();
}
