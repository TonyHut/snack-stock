// Карточка «Errors» во вкладке More: последние ошибки (с телефона и из облака), тап — подробности.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { errorSheet, showTech } from '../error-popup.js';

let journal = null, dirty = true, wasOpen = false, list = [], loading = false;

export function initErrorsView(j) {
  journal = j;
  j.onChange(() => { dirty = true; if (state.view === 'more') renderErrors(); });
  $('errs').onclick = async e => {
    const row = e.target.closest('[data-err]');
    if (row) { const r = list.find(x => x.id === row.dataset.err); if (r) errorSheet(r); return; }
    if (e.target.id === 'errRefresh') { dirty = true; renderErrors(); }
    if (e.target.id === 'errClear') {
      const b = e.target;
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to clear'; return; }
      await journal.clear(); dirty = true; renderErrors();
    }
  };
}

// Вызывается из renderMore. Из облака читаем, только когда открыли More или что-то поменялось.
export async function renderErrors() {
  const open = state.view === 'more';
  if (open && !wasOpen) dirty = true;
  wasOpen = open;
  $('errs').classList.toggle('hide', !showTech());
  if (!open || !dirty || loading || !journal) return;
  dirty = false; loading = true;
  let res;
  try { res = await journal.list(); } finally { loading = false; }
  list = res.items;
  const where = state.mode === 'demo' ? 'Demo: errors are shown here but not saved.'
    : res.cloudOk ? 'From all phones signed in to this account. Newest first.'
    : 'From this phone only. Sign in to collect errors from every phone.';
  $('errs').innerHTML = `<h3 style="margin:0 0 6px">Errors ${list.length ? `<span class="ecount">${list.length}</span>` : ''}</h3>
    <p class="note">${where}</p>
    ${list.length ? `<div class="elist">${list.slice(0, 30).map(r => `<button class="erow" data-err="${esc(r.id)}">
      <b>${esc(r.code)}</b> <span>${esc((r.where || '').replace(/^src\//, ''))}</span>
      <small>${esc(new Date(r.t).toLocaleString())} · ${esc(r.screen)}${r.user ? ' · ' + esc(r.user) : ''}</small>
      <small>${esc(r.tech || r.msg)}</small></button>`).join('')}</div>` : '<p class="note">No errors. 🎉</p>'}
    <div class="acts" style="margin-top:8px"><button class="btn ghost" id="errRefresh">Refresh</button>${list.length ? '<button class="btn danger" id="errClear">Clear all</button>' : ''}</div>`;
}
