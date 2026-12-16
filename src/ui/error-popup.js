// Попап ошибки внизу экрана + шторка с подробностями (технический текст, стек, «Copy»).
// Коды и подробности видит хозяин; в демо — только простой текст. Роли (итерация «доступы») решат это по роли.
import { $, esc } from '../core/utils.js';
import { onReport } from '../core/errors.js';
import { DEMO } from '../core/demo.js';
import { isOwnerNow } from '../modules/team/team.js';
import { openSheet } from './sheet.js';
import { hideToast } from './toast.js';
import { copy } from './clipboard.js';

// Коды и место в коде видит только владелец склада (приглашённым — простой текст)
export const showTech = () => !DEMO && isOwnerNow();

let current = null, timer = null, locate = async () => '';

const codeLine = r => r.code + (r.where ? ' · ' + r.where.replace(/^src\//, '') : '');

function show(rec) {
  current = rec;
  hideToast(); // обычный toast (Undo) на том же месте
  $('emsg').textContent = rec.msg;
  $('ecode').textContent = showTech() ? codeLine(rec) : '';
  $('etoast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(hide, 8000);
  locate(rec).then(() => { if (current === rec && showTech()) $('ecode').textContent = codeLine(rec); });
}
const hide = () => { $('etoast').classList.remove('on'); current = null; };

// Текст для копирования: всё, что нужно, чтобы найти ошибку в коде
export const errorText = r => [`${r.code} · ${r.where || 'place unknown'}`, r.msg, r.tech,
  `screen: ${r.screen} · ${new Date(r.t).toLocaleString()} · ${r.user || 'not signed in'} · v ${r.ver || '?'}`,
  r.ua || '', '', r.stack].join('\n');

export function errorSheet(r) {
  if (!showTech()) { openSheet(`<h3>Something went wrong</h3><p>${esc(r.msg)}</p>`); return; }
  openSheet(`<h3>${esc(r.code)}</h3>
    <p style="margin:0 0 8px"><b>${esc(r.msg)}</b></p>
    <p class="note">Where: <b>${esc(r.where || 'unknown')}</b><br>Screen: ${esc(r.screen)} · ${esc(new Date(r.t).toLocaleString())}<br>
    User: ${esc(r.user || 'not signed in')} · version ${esc(r.ver || '?')}</p>
    <pre class="estack">${esc(String(r.stack).startsWith(r.tech) ? r.stack : r.tech + '\n\n' + r.stack)}</pre>
    <button class="btn wide" id="eCopy">Copy details</button>`);
  $('eCopy').onclick = () => copy(errorText(r), 'Copied. Paste it to Claude or search the code.');
}

// locateFn(rec) -> Promise<'src/файл.js:строка'> (из журнала)
export function initErrorPopup(locateFn) {
  locate = locateFn;
  onReport(rec => { if (!rec.quiet) show(rec); });
  $('etoast').onclick = e => {
    if (e.target.id === 'ex') { hide(); return; }
    const r = current; hide();
    if (r) errorSheet(r);
  };
}
