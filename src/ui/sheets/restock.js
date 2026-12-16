// Шторка «Take to machine»: загрузка автомата одним заходом.
// Сканируешь или находишь товары -> ставишь количество -> одна кнопка списывает всё со склада.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { sortedItems, findByBarcode } from '../../modules/inventory/inventory.js';
import { runLines, runTotal, runQty, addToRun, setRunQty, clearRun, commitRun } from '../../modules/restock/restock.js';
import { defaultMachine, machineName } from '../../modules/machines/machines.js';
import { scanCode } from '../../modules/scanner/barcode.js';
import { openSheet, closeSheet } from '../sheet.js';
import { picHtml } from '../pic.js';
import { render } from '../render.js';
import { toast } from '../toast.js';
import { confettiFrom } from '../fx.js';
import { canEditOrSay } from '../edit-guard.js';

const SCAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M16 8v8"/></svg>';

export function restockSheet() {
  if (!canEditOrSay()) return; // viewer: ничего не меняем (итерация 36)
  openSheet(`<h3 style="margin-bottom:2px">Take to machine</h3>
    <p class="note" style="margin-top:0">What you take from the stockroom to <b>${esc(defaultMachine().name)}</b>. Nothing changes until you tap the button at the bottom.</p>
    <label class="scan" style="height:48px;font-size:16px">${SCAN_ICON}Scan to add<input type="file" accept="image/*" capture="environment" id="rScan" class="hide"></label>
    <div id="rLines"></div>
    <label class="f" for="rQ">Add from the list</label>
    <input class="in" id="rQ" type="search" placeholder="Search name or type barcode digits" autocomplete="off">
    <div id="rPick" class="rpick"></div>
    <div class="rfoot"><button class="btn wide" id="rOk"></button><button class="reset" id="rClear">Clear list</button></div>`);

  const draw = () => {
    const lines = runLines();
    $('rLines').innerHTML = lines.length ? `<div class="rlist">${lines.map(({ item: it, n }) => `
      <div class="rl">${picHtml(it)}<div><b>${esc(it.name)}</b><span class="sub">${esc(it.qty)} in stock · ${esc(it.qty - n)} left after</span></div>
      <div class="ctl"><button class="pm" data-rq="${esc(it.id)}" data-d="-1" aria-label="One less">−</button><span class="q">${esc(n)}</span><button class="pm add" data-rq="${esc(it.id)}" data-d="1" aria-label="One more"${n >= it.qty ? ' disabled' : ''}>+</button></div></div>`).join('')}</div>`
      : '<p class="note rempty">Nothing in the list yet. Scan a product or pick it below.</p>';
    const q = $('rQ').value.trim().toLowerCase();
    const pick = sortedItems().filter(it => !runQty(it.id) && it.qty > 0 &&
      (!q || it.name.toLowerCase().includes(q) || (it.barcode && it.barcode.includes(q))));
    $('rPick').innerHTML = pick.length ? pick.map(it => `
      <button class="rp" data-radd="${esc(it.id)}">${picHtml(it)}<span><b>${esc(it.name)}</b><span class="sub">${esc(it.qty)} in stock</span></span><span class="radd">+ Add</span></button>`).join('')
      : `<p class="note">${q ? 'Nothing matches.' : 'Everything in stock is already in the list.'}</p>`;
    const total = runTotal();
    $('rOk').textContent = total ? `Take ${total} pcs from stock` : 'Take from stock';
    $('rOk').disabled = !total;
    $('rClear').classList.toggle('hide', !total);
    renderRunButton();
  };
  draw();

  $('sheet').onclick = e => {
    const t = e.target.closest('[data-rq],[data-radd]');
    if (!t) return;
    if (t.dataset.radd) addToRun(t.dataset.radd, 1);
    else setRunQty(t.dataset.rq, runQty(t.dataset.rq) + (+t.dataset.d));
    draw();
  };
  $('rQ').oninput = draw;
  $('rScan').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    toast('Reading barcode…');
    const code = await scanCode(f);
    const it = code && findByBarcode(code);
    if (!code) { toast('Barcode not recognised. Try again or search below.'); return; }
    if (!it) { toast('This product is not in your stock yet. Add it with Scan barcode first.'); return; }
    if (!it.qty) { toast(`${it.name}: none left in stock`); return; }
    addToRun(it.id, 1);
    draw();
    toast(`${it.name} · ${runQty(it.id)} in the list`);
  };
  $('rClear').onclick = () => {
    const b = $('rClear');
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to clear the list'; return; }
    clearRun(); delete b.dataset.sure; b.textContent = 'Clear list'; draw(); renderRunButton();
  };
  $('rOk').onclick = () => {
    const r = commitRun();
    if (!r) return;
    closeSheet();
    render();
    confettiFrom($('runBtn'));
    toast(`Took ${r.pcs} pcs (${r.items} item${r.items === 1 ? '' : 's'}) to ${machineName(r.machine)}`, () => { r.undo(); render(); });
  };
}

// Кнопка на главном экране показывает, сколько уже в списке
export function renderRunButton() {
  const n = runTotal();
  $('runBtn').innerHTML = `${TRUCK}Take to machine${n ? ` <span class="rcount">${n}</span>` : ''}`;
}
const TRUCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>';
