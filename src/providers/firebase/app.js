// Подключение к Firebase (один раз на всё приложение).
// Конфиг — в src/core/config.js. Если конфига нет, Firebase просто не используется.
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator } from 'firebase/firestore';
import { FIREBASE, APP_CHECK_SITE_KEY, APP_CHECK_PROVIDER } from '../../core/config.js';

// Какой «выдаватель пропусков» App Check берём — по APP_CHECK_PROVIDER из config.js (итерация 42).
// Оба класса устроены одинаково (new Класс(ключ сайта)), поэтому их можно просто положить в объект.
const APP_CHECK_PROVIDERS = { v3: ReCaptchaV3Provider, enterprise: ReCaptchaEnterpriseProvider };

let fb = null;

export const isFirebaseConfigured = () => !!(FIREBASE && FIREBASE.apiKey && FIREBASE.projectId);

export function getFirebase() {
  if (fb) return fb;
  if (!isFirebaseConfigured()) return null;
  // Для разработки: http://localhost:8080/?emu — локальные эмуляторы вместо настоящей базы
  const emu = location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu');
  const app = initializeApp(emu ? { ...FIREBASE, projectId: 'demo-snack-stock' } : FIREBASE);
  // App Check (итерации 33, 42): каждый запрос к базе несёт «пропуск» — подтверждение, что он пришёл с НАШЕГО сайта,
  // а не из чужого скрипта с нашим apiKey (apiKey публичный). reCAPTCHA работает незаметно, без картинок.
  // Пока ключа нет или это эмулятор — выключено. Пропуска база начнёт требовать, когда в консоли включат Enforce.
  const Provider = APP_CHECK_PROVIDERS[APP_CHECK_PROVIDER];
  if (APP_CHECK_SITE_KEY && Provider && !emu) {
    try { initializeAppCheck(app, { provider: new Provider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true }); }
    catch (e) { console.warn('App Check is off', e); }
  }
  const auth = getAuth(app);
  // Кэш на устройстве: приложение работает без интернета и досинхронизирует потом
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  if (emu) {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, 'localhost', 8085);
  }
  fb = { app, auth, db };
  return fb;
}
