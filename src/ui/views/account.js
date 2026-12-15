// Карточка «Account» во вкладке More: вход, регистрация, выход.
// Показывается только если Firebase настроен и мы не внутри артефакта Claude.
import { $, esc } from '../../core/utils.js';
import { state } from '../../core/state.js';
import { isFirebaseConfigured } from '../../providers/firebase/app.js';
import { signIn, signUp, signOut, resetPassword, authErrorText } from '../../providers/firebase/auth.js';
import { saveLocal, saveKitchenLocal } from '../../core/storage.js';
import { toast } from '../toast.js';
import { render } from '../render.js';

let shownFor; // для кого уже нарисована карточка — чтобы не стирать то, что человек печатает

export function renderAccount() {
  const on = isFirebaseConfigured() && state.mode !== 'claude' && state.mode !== 'demo';
  $('acct').classList.toggle('hide', !on);
  $('acctHint').classList.toggle('hide', !on || !state.authReady || !!state.user);
  if (!on || !state.authReady) return;
  const key = state.user ? state.user.uid : '';
  if (shownFor !== key) {
    shownFor = key;
    if (state.user) renderSignedIn(); else renderSignedOut();
  }
  if (state.user) renderSync();
}

// Строка статуса: синхронизировано или ждём интернет
function renderSync() {
  const el = $('aSync');
  el.classList.toggle('off', !state.online);
  el.querySelector('span').textContent = state.online ? 'Synced. Changes save online right away.' : 'Offline. Changes are kept on this phone and will sync when you are back online.';
}

function renderSignedIn() {
  $('acct').innerHTML = `<h3 style="margin:0 0 6px">Account</h3>
    <p class="acct-me">Signed in as <b>${esc(state.user.email)}</b></p>
    <p class="sync" id="aSync"><i></i><span></span></p>
    <p class="note">Items and history are saved in the online database. Sign in with the same email on another phone to see the same stock.</p>
    <button class="btn ghost wide" id="aOut">Sign out</button>`;
  $('aOut').onclick = async () => {
    const b = $('aOut');
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to sign out'; return; }
    await signOut();
    // Данные остаются в аккаунте; с телефона их убираем, чтобы следующий человек их не увидел
    state.items = {}; state.logs = {};
    state.kitchen = { fridges: {}, items: {}, logs: {} };
    saveLocal(); saveKitchenLocal();
    render();
    toast('Signed out. Your items stay in your account.');
  };
}

function renderSignedOut() {
  $('acct').innerHTML = `<h3 style="margin:0 0 6px">Account</h3>
    <p class="note">Sign in to keep your items safe online and see them on any phone. Items already on this phone are uploaded the first time you sign in.</p>
    <label class="f" for="aEmail">Email</label><input class="in" id="aEmail" type="email" autocomplete="email" inputmode="email">
    <label class="f" for="aPass">Password</label><input class="in" id="aPass" type="password" autocomplete="current-password" placeholder="At least 6 characters">
    <div class="acts" style="margin-top:12px"><button class="btn" id="aIn">Sign in</button><button class="btn ghost" id="aUp">Create account</button></div>
    <button class="reset" id="aReset">Forgot password?</button>
    <p class="acct-err" id="aErr"></p>`;
  const creds = () => [$('aEmail').value.trim(), $('aPass').value];
  const run = async (fn, btn) => {
    $('aErr').textContent = '';
    btn.disabled = true;
    try { await fn(); } catch (e) { $('aErr').textContent = authErrorText(e); }
    btn.disabled = false;
  };
  $('aIn').onclick = () => run(() => signIn(...creds()), $('aIn'));
  $('aUp').onclick = () => run(() => signUp(...creds()), $('aUp'));
  $('aReset').onclick = () => run(async () => {
    const [email] = creds();
    if (!email) { $('aEmail').focus(); throw { code: 'invalid-email' }; }
    await resetPassword(email);
    toast('Password reset email sent');
  }, $('aReset'));
}
