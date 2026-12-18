// Шторка «заказ на кухню»: отметить, что докупить, и отправить списком (WhatsApp / копировать)
// или фото-коллажами. Логика списка и коллажей — общие модули order/order.js и order/card.js, как во вкладке Order.
import { $, esc } from '../../core/utils.js';
import { orderText, whatsappUrl, pickedLines, photoGroups, byQtyAsc } from '../../modules/order/order.js';
import { collageFiles } from '../../modules/order/card.js';
import { kitchenItems, kitchenDefaultLine, isKitchenLow, fridgeName, fridgeOf } from '../../modules/kitchen/kitchen.js';
import { qtyStepHtml, onQtyStep } from '../qty-step.js';
import { shareFiles, canShareFiles, downloadFiles } from '../../providers/platform/share.js';
import { openSheet } from '../sheet.js';
import { picHtml } from '../pic.js';
import { copy } from '../clipboard.js';
import { toast } from '../toast.js';
import { setEnabled, guardOff } from '../enable.js';

const TITLE = 'Kitchen list';

export function kitchenOrderSheet() {
  const all = kitchenItems().sort(byQtyAsc);
  const ord = Object.fromEntries(all.map(it => [it.id, kitchenDefaultLine(it)]));
  let mode = 'text', files = [], urls = [], job = 0, filesKey = '';

  const row = it => {
    const l = ord[it.id], id = esc(it.id);
    return `<div class="ord${it.qty <= 0 ? ' out' : isKitchenLow(it) ? ' low' : ''}">
      <label><input type="checkbox" data-oc="${id}" aria-label="Include ${esc(it.name)}">
      ${picHtml(it)}<span class="on-n"><b>${esc(it.name)}</b><span class="sub">${it.qty <= 0 ? 'Out' : esc(it.qty) + ' left'} · ${esc(fridgeName(fridgeOf(it)))}</span></span></label>
      ${qtyStepHtml(it.id, l.n)}</div>`;
  };
  const low = all.filter(isKitchenLow), rest = all.filter(it => !isKitchenLow(it));
  openSheet(`<h3>Kitchen shopping list</h3>
    <p class="note" style="margin-top:0">Tick what to buy, change amounts, then send.</p>
    <div id="koList">${!all.length ? '<p class="note">Add products first.</p>'
      : (low.length ? `<h3 class="grp">Running out</h3><div class="ords">${low.map(row).join('')}</div>` : '')
      + (rest.length ? `<h3 class="grp">Enough</h3><div class="ords">${rest.map(row).join('')}</div>` : '')}</div>
    <div class="seg seg2" id="koModes" style="margin-top:10px"><button data-omode="text">Text</button><button data-omode="photos">Photos</button></div>
    <div id="koTextBox"><pre class="msg" id="koText"></pre>
      <div class="acts"><a class="btn" id="koWa" href="#" target="_blank" rel="noopener">Send to WhatsApp</a><button class="btn ghost" id="koCp">Copy text</button></div></div>
    <div id="koPhotoBox" class="hide"><div class="ophotos" id="koPhotos"></div>
      <div class="acts"><button class="btn" id="koShare">Share photos</button></div></div>`);

  const send = () => {
    $('koModes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.omode === mode));
    $('koTextBox').classList.toggle('hide', mode !== 'text');
    $('koPhotoBox').classList.toggle('hide', mode !== 'photos');
    const { text, count } = orderText(all, ord, new Date(), TITLE);
    $('koText').textContent = text;
    $('koWa').href = whatsappUrl(text);
    // Ничего не отмечено — кнопки выключены (иначе WhatsApp открывался с пустым сообщением)
    setEnabled($('koWa'), count > 0);
    setEnabled($('koCp'), count > 0);
    setEnabled($('koShare'), pickedLines(all, ord).length > 0);
    if (mode === 'photos') photos();
  };
  // Коллажи готовим заранее, чтобы «Поделиться» открылось сразу после тапа (iPhone требует)
  const photos = async () => {
    const lines = pickedLines(all, ord);
    const key = lines.map(({ it, n }) => it.id + ':' + n).join('|');
    if (key === filesKey) return;
    filesKey = key;
    const my = ++job;
    urls.forEach(u => URL.revokeObjectURL(u)); files = []; urls = [];
    if (!lines.length) { $('koPhotos').innerHTML = '<p class="note">Tick products above — their photo cards appear here.</p>'; return; }
    $('koPhotos').innerHTML = '<p class="note">Making photo cards…</p>';
    const made = await collageFiles(photoGroups(lines)).catch(() => null);
    if (my !== job) return;
    if (!made) { $('koPhotos').innerHTML = '<p class="note">Could not make photo cards.</p>'; return; }
    files = made; urls = made.map(f => URL.createObjectURL(f));
    $('koPhotos').innerHTML = urls.map((u, i) => `<img src="${u}" alt="Photo ${i + 1}">`).join('');
    $('koShare').textContent = `${canShareFiles(files) ? 'Share' : 'Save'} ${files.length} photo${files.length > 1 ? 's' : ''}`;
  };

  $('koList').addEventListener('change', e => {
    const t = e.target; if (!t.dataset.oc) return;
    const l = ord[t.dataset.oc];
    l.on = t.checked;
    const r = t.closest('.ord');
    r.classList.toggle('on', l.on);
    if (l.on && !(l.n > 0)) { l.n = 1; r.querySelector('.num').value = 1; } // на кухне по умолчанию 1
    send();
  });
  $('koList').addEventListener('input', e => {
    const t = e.target; if (!t.dataset.on) return;
    const l = ord[t.dataset.on], v = parseInt(t.value) || 0;
    l.n = Math.max(0, v);
    if (v > 0) { l.on = true; const c = t.closest('.ord'); c.classList.add('on'); c.querySelector('[data-oc]').checked = true; }
    send();
  });
  onQtyStep($('koList'), id => ord[id], send); // −/+ у количества, как в Order (итерация 40)
  $('koModes').onclick = e => { const b = e.target.closest('[data-omode]'); if (b) { mode = b.dataset.omode; send(); } };
  ['koWa', 'koCp', 'koShare'].forEach(id => guardOff($(id)));
  $('koCp').onclick = () => copy($('koText').textContent, 'List copied');
  $('koShare').onclick = async () => {
    if (!files.length) { toast(filesKey ? 'Photo cards are still being made' : 'Tick products first'); return; }
    try { if (await shareFiles(files, TITLE) === 'unsupported') { downloadFiles(files); toast('Photos saved'); } }
    catch (err) { toast('Could not share: ' + (err.message || err)); }
  };
  send();
}
