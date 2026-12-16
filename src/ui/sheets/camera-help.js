// Шторка «Камера не открылась»: встроенный браузер мессенджера, запрос разрешения на камеру,
// где включить доступ в настройках, и запасной путь — ввести цифры. Плюс «сторож» на кнопке Scan.
import { $, esc } from '../../core/utils.js';
import { report } from '../../core/errors.js';
import { cameraState, canAskCamera, askCamera, inAppBrowser } from '../../providers/platform/camera.js';
import { openSheet, closeSheet } from '../sheet.js';
import { showTech } from '../error-popup.js';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const SETTINGS = {
  ios: 'iPhone: Settings → Apps → Safari → Camera → Allow. In Safari you can also tap «aA» in the address bar → Website Settings → Camera → Allow.',
  android: 'Android: Chrome → ⋮ → Settings → Site settings → Camera → allow this site. Also check phone Settings → Apps → Chrome → Permissions → Camera.',
};

const RESULT = {
  granted: '✅ Now tap «Take a photo».',
  denied: '⛔ The camera is blocked for this site. The browser will not ask again — turn it on in settings:',
  none: 'No camera found on this device.',
  unavailable: 'This browser cannot ask for the camera. Open the site in Safari or Chrome.',
  error: 'The camera did not start. Close other apps that use the camera and try again.',
};

// o: { onFile(файл), onType() } — что делать с новым фото и с кнопкой «ввести цифры»
// result — ответ askCamera, если уже спрашивали (шторка перерисовывается с ответом)
export function cameraHelp(o, result) {
  const app = inAppBrowser();
  const st = result || (cameraState() === 'denied' ? 'denied' : '');
  const codeOf = { denied: 'ERR-CAM-01', none: 'ERR-CAM-03', error: 'ERR-CAM-03', unavailable: 'ERR-CAM-03' };
  openSheet(`<h3>${st === 'granted' ? 'Camera allowed' : 'The camera did not open'}</h3>
    ${app ? `<p class="note"><b>You opened this inside ${esc(app)}.</b> Its built-in browser often blocks the camera.
      Tap ⋯ (or Share) → <b>Open in Safari / Chrome</b>.</p>` : ''}
    ${st ? `<p class="note">${RESULT[st]}${showTech() && codeOf[st] ? ` <b>${codeOf[st]}</b>` : ''}</p>` : ''}
    ${st === 'denied' ? `<p class="note">${isIOS() ? SETTINGS.ios : SETTINGS.android}</p>` : ''}
    ${st !== 'granted' && st !== 'denied' && canAskCamera() ? '<button class="btn wide" id="chAsk" style="margin:6px 0">Allow camera</button>' : ''}
    <label class="btn ${st === 'granted' ? '' : 'ghost'} wide" style="margin:6px 0;cursor:pointer">📷 Take a photo<input type="file" accept="image/*" capture="environment" id="chFile" class="hide"></label>
    <button class="btn ghost wide" id="chType" style="margin-top:6px">Type the digits instead</button>`);
  $('chFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { closeSheet(); o.onFile(f); } };
  $('chType').onclick = () => { closeSheet(); o.onType(); };
  if ($('chAsk')) $('chAsk').onclick = async () => {
    $('chAsk').textContent = 'Asking…';
    const { result: r, error } = await askCamera();
    if (r !== 'granted') report(error || new Error('camera: ' + r + (app ? ' (in ' + app + ')' : '')), { code: codeOf[r] || 'ERR-CAM-03', quiet: true });
    cameraHelp(o, r);
  };
}

// Сторож на кнопке Scan (label с <input type=file> внутри). Кнопка одна, а дальше так:
// - камера сайту уже запрещена -> сразу шторка «где включить» вместо молчания;
// - камера сайту уже разрешена -> не следим вовсе: разрешение не мешает, а медленная камера не повод паниковать;
// - иначе даём браузеру открыть камеру и смотрим: если за 3 с страница не ушла в фон и не потеряла фокус,
//   значит камера не открылась -> сами просим доступ (запрос браузера), а потом шторка с ответом.
// - iPhone/iPad -> тоже не следим (итерация 30): камера iOS открывается поверх страницы, а страница не уходит в фон
//   и не теряет фокус, так что сторож всегда думал «не открылась». Разрешение сайта системной камере iOS не нужно.
// Итерация 29: было 1,5 с — на некоторых Android камера открывается дольше, и шторка выскакивала поверх открытой камеры.
const OPEN_WAIT = 3000;
export function guardScan(input, o) {
  input.closest('label').addEventListener('click', e => {
    if (e.target === input) return; // второй, «внутренний» клик браузера по самому полю
    if (cameraState() === 'denied') {
      e.preventDefault();
      report(new Error('Scan tapped, camera blocked for this site' + inAppNote()), { code: 'ERR-CAM-02', quiet: true });
      cameraHelp(o, 'denied');
      return;
    }
    if (cameraState() !== 'granted' && !isIOS()) watchCameraOpened(input, o);
  });
}

function watchCameraOpened(input, o) {
  let opened = false;
  const mark = () => { opened = true; };
  window.addEventListener('blur', mark);
  document.addEventListener('visibilitychange', mark);
  input.addEventListener('change', mark);
  setTimeout(async () => {
    window.removeEventListener('blur', mark);
    document.removeEventListener('visibilitychange', mark);
    input.removeEventListener('change', mark);
    if (opened || document.hidden || !document.hasFocus()) return; // камера (или выбор фото) открылась — всё хорошо
    if (cameraState() === 'granted') return;                       // пока ждали, разрешение появилось — не мешаем
    report(new Error('Scan tapped, camera did not open' + inAppNote()), { code: 'ERR-CAM-04', quiet: true });
    const { result, error } = await askCamera();
    if (result !== 'granted' && result !== 'unavailable') report(error || new Error('camera: ' + result), { code: result === 'denied' ? 'ERR-CAM-01' : 'ERR-CAM-03', quiet: true });
    cameraHelp(o, result);
  }, OPEN_WAIT);
}

const inAppNote = () => inAppBrowser() ? ' (in ' + inAppBrowser() + ')' : '';

// Полоска сверху, если сайт открыт внутри мессенджера (там камера часто не работает)
export function showInAppBar() {
  const app = inAppBrowser();
  if (!app) return;
  $('inAppBar').textContent = `Opened inside ${app}: the camera may not work. Tap ⋯ → Open in Safari / Chrome.`;
  $('inAppBar').classList.remove('hide');
}
