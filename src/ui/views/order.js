// Вкладка «Order»: список закупки по типам, галочки, отправка текстом (WhatsApp) или фотокарточками.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { CATS, LOW_STOCK, ORDER_DEFAULT } from '../../core/config.js';
import { defaultLine, orderText, whatsappUrl, needsOrder, byQtyAsc, pickedLines, photoGroups } from '../../modules/order/order.js';
import { collageFiles } from '../../modules/order/card.js';
import { shareFiles, canShareFiles, downloadFiles } from '../../providers/platform/share.js';
import { picHtml } from '../pic.js';
import { copy } from '../clipboard.js';
import { toast } from '../toast.js';
import { setEnabled, guardOff } from '../enable.js';
import { qtyStepHtml, onQtyStep } from '../qty-step.js';

let ord = {};        // id -> { on, n } — выбор пользователя, живёт пока открыта вкладка
let cat = 'All';     // какой тип показан в списке: All / Snack / Drink / Other
let mode = 'text';   // как отправлять: text / photos
export const resetOrder = () => { ord = {}; };

const catOf = it => CATS.includes(it.cat) ? it.cat : 'Other';
const items = () => Object.values(state.items);

const row = it => {
  const l = ord[it.id], id = esc(it.id);
  return `<div class="ord${l.on ? ' on' : ''}${it.qty <= 0 ? ' out' : needsOrder(it) ? ' low' : ''}">
    <label><input type="checkbox" data-oc="${id}"${l.on ? ' checked' : ''} aria-label="Include ${esc(it.name)}">
    ${picHtml(it)}<span class="on-n"><b>${esc(it.name)}</b><span class="sub">${it.qty <= 0 ? 'Out' : esc(it.qty) + ' left'}</span></span></label>
    ${qtyStepHtml(it.id, l.n)}</div>`;
};

export function renderOrder() {
  const all = items();
  for (const it of all) if (!ord[it.id]) ord[it.id] = defaultLine(it);
  const lowCount = c => all.filter(it => (c === 'All' || catOf(it) === c) && needsOrder(it)).length;
  $('ordCats').innerHTML = ['All', ...CATS].map(c => {
    const k = lowCount(c);
    return `<button class="chip${cat === c ? ' on' : ''}" data-ocat="${c}">${c === 'All' ? 'All' : c + 's'}${k ? ' · ' + k : ''}</button>`;
  }).join('');
  const shown = all.filter(it => cat === 'All' || catOf(it) === cat).sort(byQtyAsc);
  const low = shown.filter(needsOrder), rest = shown.filter(it => !needsOrder(it));
  $('ordList').innerHTML = !all.length ? '<p class="note">Add items first.</p>'
    : !shown.length ? '<p class="note">No items of this type.</p>'
    : (low.length ? `<h3 class="grp">Running out · ${LOW_STOCK} or less</h3><div class="ords">${low.map(row).join('')}</div>` : '')
    + (rest.length ? `<h3 class="grp">Enough in stock</h3><div class="ords">${rest.map(row).join('')}</div>` : '');
  renderSend();
}

// Нижняя карточка: Text / Photos
function renderSend() {
  $('ordModes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.omode === mode));
  $('ordTextBox').classList.toggle('hide', mode !== 'text');
  $('ordPhotoBox').classList.toggle('hide', mode !== 'photos');
  const { text, count } = orderText(items(), ord);
  $('ordText').textContent = text;
  $('waBtn').href = whatsappUrl(text);
  // Ничего не отмечено — отправлять нечего: кнопки выключены (иначе WhatsApp открывался с пустым сообщением)
  setEnabled($('waBtn'), count > 0);
  setEnabled($('cpBtn'), count > 0);
  if (mode === 'photos') renderPhotos();
}

// Фотокарточки готовим заранее: на iPhone «Поделиться» должно открыться сразу после тапа,
// без долгого ожидания, иначе браузер его запретит.
let files = [], urls = [], job = 0, filesKey = '';
async function renderPhotos() {
  const lines = pickedLines(items(), ord);
  const key = lines.map(({ it, n }) => `${it.id}:${n}:${it.upd || ''}:${it.name}`).join('|');
  const btn = $('shareBtn');
  setEnabled(btn, lines.length > 0);
  if (key === filesKey) return;
  filesKey = key;
  const my = ++job;
  if (!lines.length) { setPhotos([]); $('ordPhotos').innerHTML = '<p class="note">Tick items above — their photo cards appear here.</p>'; return; }
  $('ordPhotos').innerHTML = '<p class="note">Making photo cards…</p>';
  const made = await collageFiles(photoGroups(lines)).catch(() => null);
  if (my !== job) return; // пока рисовали, выбор поменялся — эти карточки уже не нужны
  if (!made) { $('ordPhotos').innerHTML = '<p class="note">Could not make photo cards.</p>'; return; }
  setPhotos(made);
  $('ordPhotos').innerHTML = urls.map((u, i) => `<img src="${u}" alt="Photo ${i + 1}">`).join('');
  btn.textContent = canShareFiles(files) ? `Share ${files.length} photo${files.length > 1 ? 's' : ''}` : `Save ${files.length} photo${files.length > 1 ? 's' : ''}`;
}
function setPhotos(f) {
  urls.forEach(u => URL.revokeObjectURL(u));
  files = f;
  urls = f.map(x => URL.createObjectURL(x));
  if (!f.length) $('shareBtn').textContent = 'Share photos';
}

async function sharePhotos() {
  if (!files.length) { toast(filesKey ? 'Photo cards are still being made' : 'Tick items first'); return; }
  try {
    const r = await shareFiles(files, 'Shopping list');
    if (r === 'unsupported') { downloadFiles(files); toast('Photos saved'); }
  } catch (e) { toast('Could not share: ' + (e.message || e)); }
}

export function initOrderView() {
  $('ordList').addEventListener('change', e => {
    const t = e.target;
    if (!t.dataset.oc) return;
    const l = ord[t.dataset.oc];
    l.on = t.checked;
    const r = t.closest('.ord');
    r.classList.toggle('on', l.on);
    if (l.on && !(l.n > 0)) { l.n = ORDER_DEFAULT; r.querySelector('.num').value = l.n; } // отметил пустую строку — сразу 10
    renderSend();
  });
  $('ordList').addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.on) return;
    const l = ord[t.dataset.on], v = parseInt(t.value) || 0;
    l.n = Math.max(0, v);
    if (v > 0) {
      l.on = true;
      const c = $('ordList').querySelector(`[data-oc="${CSS.escape(t.dataset.on)}"]`);
      if (c) { c.checked = true; c.closest('.ord').classList.add('on'); }
    }
    renderSend();
  });
  onQtyStep($('ordList'), id => ord[id], renderSend); // −/+ у количества (итерация 40)
  $('ordCats').addEventListener('click', e => {
    const b = e.target.closest('[data-ocat]');
    if (b) { cat = b.dataset.ocat; renderOrder(); }
  });
  $('ordModes').addEventListener('click', e => {
    const b = e.target.closest('[data-omode]');
    if (b) { mode = b.dataset.omode; renderSend(); }
  });
  ['waBtn', 'cpBtn', 'shareBtn'].forEach(id => guardOff($(id)));
  $('cpBtn').onclick = () => copy($('ordText').textContent, 'List copied');
  $('shareBtn').onclick = sharePhotos;
}
