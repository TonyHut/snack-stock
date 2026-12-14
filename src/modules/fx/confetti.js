// Физика конфетти без DOM: создать частицы и сдвинуть их на один кадр.
// Рисует их src/ui/fx.js. Здесь только числа, поэтому модуль можно переиспользовать (и проверить без браузера).

export const CONFETTI_COLORS = ['#F2F098', '#7B9268', '#9CB687', '#FBF9CA', '#e8a33d', '#d9573f'];
const GRAVITY = 1400;   // px/с², тянет вниз
const DRAG = 1.6;       // сопротивление воздуха: чем больше, тем быстрее гаснет скорость
export const LIFE = 1.6; // сколько секунд живёт частица

// n частиц вылетают веером вверх из точки (x, y)
export function makeParticles(n, x, y, colors = CONFETTI_COLORS, rnd = Math.random) {
  return Array.from({ length: n }, () => {
    const angle = -Math.PI / 2 + (rnd() - 0.5) * 1.9;   // вверх ± ~55°
    const speed = 450 + rnd() * 550;
    return {
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + rnd() * 5, h: 4 + rnd() * 4,
      rot: rnd() * Math.PI, spin: (rnd() - 0.5) * 14,
      color: colors[Math.floor(rnd() * colors.length)],
      age: 0,
    };
  });
}

// Сдвинуть частицу на dt секунд. Возвращает false, когда она «умерла».
export function stepParticle(p, dt) {
  const k = Math.exp(-DRAG * dt);
  p.vx *= k;
  p.vy = p.vy * k + GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.rot += p.spin * dt;
  p.age += dt;
  return p.age < LIFE;
}

// Прозрачность: последние 30% жизни плавно исчезает
export const fade = p => Math.min(1, (LIFE - p.age) / (LIFE * 0.3));
