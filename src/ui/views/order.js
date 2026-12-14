// Вкладка «Order»: список закупки с галочками и отправка в WhatsApp.
import { $, esc } from '../../core/utils.js';
import { sortedItems } from '../../modules/inventory/inventory.js';
import { defaultLine, orderText, whatsappUrl } from '../../modules/order/order.js';
import { picHtml } from '../pic.js';
import { copy } from '../clipboard.js';

let ord = {}; // id -> { on, n } — выбор пользователя, живёт пока открыта вкладка
export const resetOrder = () => { ord = {}; };

export function renderOrder() {
  const all = sortedItems();
  for (const it of all) if (!ord[it.id]) ord[it.id] = defaultLine(it);
  $('ordList').innerHTML = all.length ? all.map(it => `
    <div class="ord"><input type="checkbox" data-oc="${esc(it.id)}"${ord[it.id].on ? ' checked' : ''} aria-label="Include ${esc(it.name)}">
    ${picHtml(it)}<div><b>${esc(it.name)}</b><span class="sub">${esc(it.qty)} left</span></div>
    <input class="num" type="number" inputmode="numeric" min="1" value="${esc(ord[it.id].n)}" data-on="${esc(it.id)}" aria-label="Amount"></div>`).join('')
    : '<p class="note">Add items first.</p>';
  updateText();
}

function updateText() {
  const { text, count } = orderText(sortedItems(), ord);
  $('ordText').textContent = text;
  $('waBtn').href = whatsappUrl(text);
  $('waBtn').style.opacity = count ? 1 : .4;
}

export function initOrderView() {
  $('ordList').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.oc) { ord[t.dataset.oc].on = t.checked; updateText(); }
  });
  $('ordList').addEventListener('input', e => {
    const t = e.target;
    if (!t.dataset.on) return;
    ord[t.dataset.on].n = Math.max(1, parseInt(t.value) || 1);
    ord[t.dataset.on].on = true;
    const c = $('ordList').querySelector(`[data-oc="${CSS.escape(t.dataset.on)}"]`);
    if (c) c.checked = true;
    updateText();
  });
  $('cpBtn').onclick = () => copy($('ordText').textContent, 'List copied');
}
