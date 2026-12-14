// Подключение к Firebase (один раз на всё приложение).
// Конфиг — в src/core/config.js. Если конфига нет, Firebase просто не используется.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator } from 'firebase/firestore';
import { FIREBASE } from '../../core/config.js';

let fb = null;

export const isFirebaseConfigured = () => !!(FIREBASE && FIREBASE.apiKey && FIREBASE.projectId);

export function getFirebase() {
  if (fb) return fb;
  if (!isFirebaseConfigured()) return null;
  // Для разработки: http://localhost:8080/?emu — локальные эмуляторы вместо настоящей базы
  const emu = location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu');
  const app = initializeApp(emu ? { ...FIREBASE, projectId: 'demo-snack-stock' } : FIREBASE);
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
