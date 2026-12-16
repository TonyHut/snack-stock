// Service worker (итерация 34): маленький скрипт, который браузер ставит рядом с сайтом.
// Он стоит между страницей и сетью и умеет отдать сохранённую копию, когда сети нет.
// Правила:
//   - сама страница (index.html): СНАЧАЛА СЕТЬ — с интернетом всегда свежая версия (автообновление не страдает),
//     без интернета (или сеть молчит дольше 4 с) — последняя сохранённая копия;
//   - version.json и errmap.json — только сеть: по ним приложение узнаёт о новой версии;
//   - иконки, фото демо, библиотеки сканера/фото (ort/, zx/), шрифты — из сохранённого, если есть (они не меняются);
//   - всё остальное (Firebase, Google) — не трогаем: у Firestore свой кэш на телефоне.
// Номер версии подставляет сборка (scripts/build.mjs).
const VERSION = '__VERSION__';
const PAGES = 'pages-' + VERSION;   // страница — своя для каждой версии, старые удаляем
const STATIC = 'static-v1';         // библиотеки и картинки — общие для всех версий (20 МБ не качаем заново)
const NET_WAIT = 4000;

self.addEventListener('install', e => {
  // Сразу сохраняем страницу этой версии, чтобы офлайн работал даже без второго открытия
  e.waitUntil(caches.open(PAGES).then(c => c.add(new Request('./', { cache: 'reload' }))).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pages-') && k !== PAGES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (req.mode === 'navigate') return e.respondWith(page(req));
  if (same && /\/(version|errmap)\.json$/.test(url.pathname)) return; // только сеть
  if (same && /\/(ort|zx|demo|icons)\/|manifest\.webmanifest$/.test(url.pathname)) return e.respondWith(stored(req));
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return e.respondWith(stored(req));
});

// Страница: сеть (не дольше NET_WAIT), удачный ответ сохраняем; нет сети — сохранённая копия
async function page(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), NET_WAIT))]);
    if (res.ok) cache.put('./', res.clone());
    return res;
  } catch (err) {
    const copy = await cache.match('./') || await caches.match('./');
    if (copy) return copy;
    throw err;
  }
}

// Неизменные файлы: из сохранённого, иначе из сети (и сохранить)
async function stored(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') (await caches.open(STATIC)).put(req, res.clone());
  return res;
}
