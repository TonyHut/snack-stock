// Провайдер входа: email + пароль через Firebase Authentication.
// Интерфейс: onUserChanged(cb), signIn, signUp, signOut, resetPassword.
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as fbSignOut, sendPasswordResetEmail, sendEmailVerification, reload } from 'firebase/auth';
import { getFirebase } from './app.js';

const auth = () => getFirebase().auth;

// cb(user | null) — вызывается при входе, выходе и при старте приложения
const toUser = u => u ? { uid: u.uid, email: String(u.email || '').toLowerCase(), verified: !!u.emailVerified } : null;
export const onUserChanged = cb => onAuthStateChanged(auth(), u => cb(toUser(u)));
// Подтверждение email (итерация 27): без него нельзя принять приглашение — иначе чужой email мог бы забрать его
export const sendVerifyEmail = () => sendEmailVerification(auth().currentUser);
// Человек нажал ссылку в письме -> перечитать вход (и пропуск для базы), вернуть свежего пользователя
export async function refreshUser() {
  const u = auth().currentUser;
  if (!u) return null;
  await reload(u);
  await u.getIdToken(true);
  return toUser(auth().currentUser);
}

export const signIn = (email, password) => signInWithEmailAndPassword(auth(), email, password);
export const signUp = (email, password) => createUserWithEmailAndPassword(auth(), email, password);
export const signOut = () => fbSignOut(auth());
export const resetPassword = email => sendPasswordResetEmail(auth(), email);

// Понятные сообщения вместо кодов ошибок Firebase
export function authErrorText(e) {
  const code = e && e.code || '';
  if (/invalid-credential|wrong-password|user-not-found/.test(code)) return 'Wrong email or password.';
  if (/email-already-in-use/.test(code)) return 'This email already has an account. Sign in instead.';
  if (/weak-password/.test(code)) return 'Password must be at least 6 characters.';
  if (/invalid-email/.test(code)) return 'That email does not look right.';
  if (/too-many-requests/.test(code)) return 'Too many tries. Wait a minute and try again.';
  if (/network/.test(code)) return 'No internet connection.';
  return 'Something went wrong: ' + (code || e);
}
