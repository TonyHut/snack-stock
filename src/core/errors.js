// Ядро ошибок: одна точка, куда приходят ВСЕ ошибки приложения.
// Само ничего не показывает и никуда не пишет — только собирает запись и раздаёт её подписчикам:
// UI (попап), журналы (телефон, Firebase; потом можно Sentry). Это паттерн «издатель — подписчики».
import { state } from './state.js';
import { uid } from './utils.js';

// Каталог кодов: код -> простой текст для человека. Код ищи по проекту (grep), он стоит рядом с местом ошибки.
export const CODES = {
  'ERR-JS-01': 'Something went wrong on this screen.',          // любая непойманная ошибка (window error)
  'ERR-JS-02': 'Something went wrong in the background.',       // непойманная ошибка в async-коде (Promise)
  'ERR-SAVE-01': 'Could not save to the cloud. It is kept on this phone.', // cloud-sync: запись не прошла
  'ERR-SAVE-02': 'Cloud storage is full. Delete old items or history.',    // cloud-sync: квота
  'ERR-STORE-01': 'Could not save on this phone. Download a backup in More.', // providers/storage: запись на телефон не прошла
  'ERR-STORE-02': 'Phone storage did not open. Using the old storage.',     // main.js: IndexedDB не открылась (тихо, в журнал)
  'ERR-SYNC-01': 'Could not load data from the cloud.',          // cloud-sync: чтение (onSnapshot) упало
  'ERR-SYNC-02': 'Could not open your online stock.',            // main.js: connectFirebaseCloud упал
  'ERR-SCAN-01': 'The barcode reader failed.',                   // scanner/barcode.js: ошибка при чтении
  'ERR-SCAN-02': 'The barcode reader did not load.',             // scanner/barcode.js: zxing не скачался (часто — нет интернета)
  'ERR-SCAN-03': 'The photo could not be opened.',               // scanner/barcode.js: браузер не открыл файл фото
  'ERR-SCAN-04': 'No barcode found on the photo.',               // scanner/barcode.js: прочитали, но штрихкода не нашли
  'ERR-CAM-01': 'The camera is blocked for this site.',         // ui/sheets/camera-help.js: человек отказал в доступе
  'ERR-CAM-02': 'Scan tapped, but the camera is blocked.',       // ui/sheets/camera-help.js: guardScan
  'ERR-CAM-03': 'The camera did not start.',                     // ui/sheets/camera-help.js: нет камеры / браузер не умеет
  'ERR-CAM-04': 'Scan tapped, but the camera did not open.',     // ui/sheets/camera-help.js: watchCameraOpened
  'ERR-TEAM-01': 'Could not update the team. Check the internet and try again.', // ui/views/team.js
  'ERR-PHOTO-01': 'Background removal failed.',                  // ui/photo-field.js
  'ERR-HOME-01': 'A block on Home could not be shown.',           // ui/views/home.js: блок Главной упал (тихо)
};

const subs = [];
// fn(запись) — вызывается на каждую ошибку. Возвращает функцию отписки.
export function onReport(fn) { subs.push(fn); return () => subs.splice(subs.indexOf(fn), 1); }

const recent = new Map(); // ключ -> время: одна и та же ошибка чаще раза в 10 секунд не повторяется
const QUIET_MS = 10000;

// Сообщить об ошибке. err — Error или что угодно; o: { code, msg (простой текст), quiet (без попапа) }
export function report(err, o = {}) {
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : safeText(err));
  const code = o.code || 'ERR-JS-01';
  const rec = {
    id: uid(),
    t: Date.now(),
    code,
    msg: o.msg || CODES[code] || CODES['ERR-JS-01'],
    tech: ((e.name && e.name !== 'Error' ? e.name + ': ' : '') + (e.message || '') + (err && err.code ? ` [${err.code}]` : '')).slice(0, 2000),
    stack: String(e.stack || '').slice(0, 3000),
    where: '',             // файл:строка в исходниках — заполнит тот, кто умеет (см. modules/errors/where.js)
    screen: state.view,
    user: state.user ? state.user.email : '',
    uid: state.user ? state.user.uid : '',
    quiet: !!o.quiet,
  };
  const key = code + '|' + rec.tech;
  if (recent.has(key) && rec.t - recent.get(key) < QUIET_MS) return null;
  recent.set(key, rec.t);
  for (const fn of subs.slice()) {
    try { fn(rec); } catch (x) { console.warn('error subscriber failed', x); } // ошибка в обработчике ошибок — не по кругу
  }
  return rec;
}

function safeText(x) { try { return JSON.stringify(x); } catch (e) { return String(x); } }
