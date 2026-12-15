// Провайдер: камера и разрешение на неё (feature detection — если браузер не умеет, тихо говорим 'unknown').
// Важно: кнопка Scan открывает системную камеру через <input type="file" capture> — сайт тут разрешения не спрашивает.
// Но если браузеру (или телефону) камера запрещена, кнопка молча ничего не делает. Отсюда:
//   cameraState() — что браузер знает про разрешение сайта: 'granted' | 'denied' | 'prompt' | 'unknown'
//   askCamera()   — вызвать настоящий запрос «Разрешить доступ к камере?» (getUserMedia) и сразу выключить камеру
//   inAppBrowser() — сайт открыт внутри мессенджера (там камера часто не работает)

let state = 'unknown';

// Один раз при запуске: узнать состояние и следить за изменениями (человек мог разрешить в настройках)
export async function watchCamera() {
  try {
    const st = await navigator.permissions.query({ name: 'camera' });
    state = st.state;
    st.onchange = () => { state = st.state; };
  } catch (e) { state = 'unknown'; } // Safari постарше и Firefox не умеют спрашивать про камеру
}
export const cameraState = () => state;
export const canAskCamera = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

// -> 'granted' | 'denied' | 'none' (камеры нет) | 'unavailable' (браузер не умеет) | 'error'
export async function askCamera() {
  if (!canAskCamera()) return { result: 'unavailable' };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    for (const t of stream.getTracks()) t.stop(); // проверили и выключили: снимать будет системная камера
    state = 'granted';
    return { result: 'granted' };
  } catch (e) {
    const name = e && e.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') { state = 'denied'; return { result: 'denied', error: e }; }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return { result: 'none', error: e };
    return { result: 'error', error: e };
  }
}

// Встроенные браузеры приложений подписываются в user agent. WhatsApp так не делает — его не узнать.
const IN_APP = [['Instagram', /Instagram/], ['Facebook', /FBAN|FBAV|FB_IAB/], ['Telegram', /Telegram/i],
  ['TikTok', /musical_ly|BytedanceWebview|TikTok/i], ['Snapchat', /Snapchat/], ['LINE', /\bLine\//], ['WeChat', /MicroMessenger/]];
// -> название приложения или ''
export function inAppBrowser(ua = navigator.userAgent) {
  const hit = IN_APP.find(([, re]) => re.test(ua));
  return hit ? hit[0] : '';
}
