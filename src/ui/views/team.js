// Карточка «Team» во вкладке More (итерация 27): кто в складе, роли, приглашения по email,
// приглашения мне (Join / Decline), переключение между складами, выйти из чужого склада.
// Защиту даёт firestore.rules; здесь — только интерфейс.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { ROLE_TEXT, INVITE_ROLES, membersList, normalizeEmail, validEmail, isOwnerNow } from '../../modules/team/team.js';
import { sendInvite, invitesOfWorkspace, deleteInvite, acceptInvite, setRole, removeMember, leaveWorkspace, renameWorkspace } from '../../providers/firebase/team.js';
import { sendVerifyEmail, refreshUser } from '../../providers/firebase/auth.js';
import { report } from '../../core/errors.js';
import { toast } from '../toast.js';

let actions = { openWorkspace: async () => {}, reloadInvites: async () => {} };
let pending = [];      // приглашения моего склада (видит владелец)
let shownKey = '';     // что уже нарисовано — чтобы не стирать то, что человек печатает
let inviteRole = 'editor';

// a: { openWorkspace(wsId), reloadInvites(), onUser(user) } — из main.js
export function initTeamView(a) { actions = { ...actions, ...a }; }

export function renderTeam() {
  const on = state.mode === 'firebase' && !!state.user && !!state.ws;
  $('team').classList.toggle('hide', !on);
  if (!on) { shownKey = ''; return; }
  const key = JSON.stringify([state.ws, state.invites, state.spaces, state.user, pending]);
  if (key === shownKey) return;
  shownKey = key;
  draw();
}

// Ошибка базы -> в журнал (тихо) + понятный текст
const fail = (e, text) => { report(e, { code: 'ERR-TEAM-01', quiet: true }); toast(text); };

function draw() {
  const ws = state.ws, owner = isOwnerNow(), mine = ws.id === state.user.uid;
  const typed = $('tEmail') ? $('tEmail').value : '';
  const typedName = $('tName') && document.activeElement === $('tName') ? $('tName').value : null;
  const spaces = { [state.user.uid]: 'My stockroom', ...state.spaces };
  $('team').innerHTML = `<h3 style="margin:0 0 6px">Team</h3>
    <p class="note">Open: <b>${esc(ws.name || 'Stockroom')}</b> · ${esc(ROLE_TEXT[ws.role] || '')}</p>
    ${Object.keys(spaces).length > 1 ? `<div class="chips wrapchips" style="margin:4px 0 8px">${Object.entries(spaces).map(([id, name]) =>
      `<button class="chip${id === ws.id ? ' on' : ''}" data-ws="${esc(id)}">${esc(name)}</button>`).join('')}</div>` : ''}
    ${invitesToMe()}
    ${owner ? ownerPart() : ''}
    ${!mine ? '<button class="btn ghost wide" id="tLeave" style="margin-top:8px">Leave this stockroom</button>' : ''}`;
  if ($('tEmail')) $('tEmail').value = typed;
  if ($('tName') && typedName !== null) { $('tName').value = typedName; $('tName').focus(); }
  wire();
}

function invitesToMe() {
  const list = state.invites.map(inv => `<div class="trow"><span>Invited to <b>${esc(inv.wsName)}</b> · ${esc(ROLE_TEXT[inv.role])}<br><small>${esc(inv.by)}</small></span>
    <button class="btn" data-join="${esc(inv.id)}">Join</button><button class="btn ghost" data-decline="${esc(inv.id)}">No</button></div>`).join('');
  const verify = state.user.verified ? '' : `<p class="note">Waiting for an invitation? Confirm your email first:
    <button class="reset" id="tVerify">send me the email</button> · <button class="reset" id="tVerified">I confirmed it</button></p>`;
  return list + verify;
}

function ownerPart() {
  const people = membersList(state.ws).map(m => m.role === 'owner'
    ? `<div class="trow"><span>${esc(m.email)}</span><span class="note">Owner</span></div>`
    : `<div class="trow"><span>${esc(m.email)}</span>
        <button class="chip${m.role === 'editor' ? ' on' : ''}" data-role="editor" data-uid="${esc(m.uid)}">${ROLE_TEXT.editor}</button>
        <button class="chip${m.role === 'viewer' ? ' on' : ''}" data-role="viewer" data-uid="${esc(m.uid)}">${ROLE_TEXT.viewer}</button>
        <button class="reset" data-remove="${esc(m.uid)}">Remove</button></div>`).join('');
  const waiting = pending.map(p => `<div class="trow"><span>${esc(p.email)} · ${esc(ROLE_TEXT[p.role])}<br><small>waiting to join</small></span>
    <button class="reset" data-cancel="${esc(p.id)}">Cancel</button></div>`).join('');
  return `<label class="f" for="tName">Stockroom name (people you invite see it)</label>
    <div class="acts"><input class="in" id="tName" value="${esc(state.ws.name || '')}" maxlength="60" autocomplete="off"><button class="btn ghost" id="tRename" style="flex:0 0 auto">Save</button></div>
    ${people}${waiting}
    <label class="f" for="tEmail">Invite by email</label>
    <input class="in" id="tEmail" type="email" inputmode="email" autocomplete="off" placeholder="friend@gmail.com">
    <div class="chips" style="margin:8px 0">${INVITE_ROLES.map(r => `<button class="chip${r === inviteRole ? ' on' : ''}" data-irole="${r}">${ROLE_TEXT[r]}</button>`).join('')}</div>
    <button class="btn wide" id="tInvite">Invite</button>
    <p class="note">They sign in with this email, confirm it, and tap <b>Join</b> here in More.</p>`;
}

function wire() {
  const el = $('team'), ws = state.ws;
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    try {
      if (d.ws && d.ws !== ws.id) await actions.openWorkspace(d.ws);
      else if (d.join) {
        const inv = state.invites.find(i => i.id === d.join);
        b.disabled = true;
        await acceptInvite(state.user, inv);
        toast(`You joined ${inv.wsName}`);
        await actions.joined(inv);
      } else if (d.decline) { await deleteInvite(d.decline); await actions.reloadInvites(); }
      else if (d.irole) { inviteRole = d.irole; shownKey = ''; renderTeam(); }
      else if (d.role && d.uid) await setRole(ws.id, d.uid, d.role);
      else if (d.remove) {
        if (!d.sure) { d.sure = 1; b.textContent = 'Tap again to remove'; return; }
        await removeMember(ws.id, d.remove);
      } else if (d.cancel) { await deleteInvite(d.cancel); await loadPending(); }
      else if (b.id === 'tInvite') await invite();
      else if (b.id === 'tRename') {
        const name = $('tName').value.trim();
        if (name) { await renameWorkspace(ws.id, name); toast('Saved'); }
      }
      else if (b.id === 'tLeave') {
        if (!d.sure) { d.sure = 1; b.textContent = 'Tap again to leave'; return; }
        await leaveWorkspace(ws.id, state.user.uid);
        await actions.left(ws.id);
      } else if (b.id === 'tVerify') { await sendVerifyEmail(); toast('Email sent. Open the link in it, then tap «I confirmed it».'); }
      else if (b.id === 'tVerified') {
        const u = await refreshUser();
        if (u && u.verified) { await actions.onUser(u); toast('Email confirmed'); } else toast('Not confirmed yet. Open the link in the email first.');
      }
    } catch (x) { b.disabled = false; fail(x, 'That did not work. Check the internet and try again.'); }
  };
}

async function invite() {
  const email = normalizeEmail($('tEmail').value);
  if (!validEmail(email)) { $('tEmail').focus(); toast('Type the email of the person you invite'); return; }
  if (email === state.user.email) { toast('That is you'); return; }
  if (membersList(state.ws).some(m => m.email === email)) { toast('Already in this stockroom'); return; }
  await sendInvite({ ws: state.ws.id, wsName: state.ws.name || 'Stockroom', email, role: inviteRole, by: state.user.email });
  $('tEmail').value = '';
  toast(`Invited ${email}. Tell them to sign in with this email.`);
  await loadPending();
}

// Приглашения моего склада (только владелец)
export async function loadPending() {
  pending = isOwnerNow() && state.ws ? await invitesOfWorkspace(state.ws.id).catch(() => []) : [];
  renderTeam();
}
