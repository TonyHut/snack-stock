// Карточка «On this phone» во вкладке More (итерация 41): где лежат данные на телефоне и сколько они занимают.
// Считаем только при открытии More: размер всей истории и фото — не бесплатная операция, при каждом +/− не нужна.
import { $ } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { storedWhere } from '../../core/storage.js';
import { usageOf, human, BOX_LIMIT } from '../../modules/device/usage.js';
import { localBoxSize } from '../../providers/storage/local.js';
import { storageInfo } from '../../providers/storage/persist.js';

const WHERE = {
  device: 'Saved in the phone\'s database (IndexedDB). It has plenty of space.',
  local: 'Saved in the small browser box (about 5 MB). If it fills up, the phone stops saving changes.',
  memory: 'Demo: nothing is saved on this phone.',
};

let wasOpen = false;

export async function renderDevice() {
  const open = state.view === 'more';
  const opened = open && !wasOpen;
  wasOpen = open;
  if (!opened) return;
  const u = usageOf(state), where = storedWhere(), box = localBoxSize();
  const part = p => p.total < 1024 ? 'empty' : `${human(p.total)} <span class="mut">· photos ${human(p.photos)} · history ${human(p.history)}</span>`;
  const boxPct = Math.min(100, Math.round(box / BOX_LIMIT * 100));
  const boxNote = where === 'device' ? 'An old copy from before the move stays there for now.' : '';
  const row = (k, v, id = '') => `<div class="drow"${id ? ` id="${id}"` : ''}><span>${k}</span><b>${v}</b></div>`;
  $('dev').innerHTML = `<h3 style="margin:0 0 6px">On this phone</h3>
    <p class="note">${WHERE[where] || WHERE.local}</p>
    ${row('Stock', part(u.stock))}
    ${row('Kitchen', part(u.kitchen))}
    ${row('Browser box', `${human(box)} of ~5 MB`)}
    <div class="meter${boxPct >= 80 ? ' hi' : ''}"><i style="width:${boxPct}%"></i></div>
    ${boxNote ? `<p class="note">${boxNote}</p>` : ''}
    <div id="devMore"></div>`;
  const info = await storageInfo();
  const more = [];
  if (info.quota) more.push(row('Free for this app', human(Math.max(0, info.quota - info.usage))));
  if (info.persisted !== null) more.push(row('Safe from auto-cleanup', info.persisted ? 'yes' : 'no'));
  if ($('devMore')) $('devMore').innerHTML = more.join('');
}
