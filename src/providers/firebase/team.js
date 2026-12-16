// Провайдер команды (итерация 27): склады, участники и приглашения в Firestore.
//   workspaces/{wsId}            { name, owner, members: { uid: роль }, names: { uid: email } }
//   invites/{wsId}:{email}       { ws, wsName, email, role, by, created } — приглашение по email
//   users/{uid}                  { current: wsId, spaces: { wsId: название } } — какой склад открыт у человека
// Кто что может — проверяет firestore.rules; здесь только запросы.
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { getFirebase } from './app.js';

const db = () => getFirebase().db;

// --- свои настройки ---
export async function loadMe(user) {
  const s = await getDoc(doc(db(), 'users', user.uid));
  return s.exists() ? s.data() : { current: user.uid, spaces: {} };
}
export const saveMe = (user, me) => setDoc(doc(db(), 'users', user.uid), { current: me.current, spaces: me.spaces || {} });

// --- склад ---
// Следить за складом (роли могут поменяться, человека могут убрать). cb(данные | null)
export const watchWorkspace = (wsId, cb, onErr) =>
  onSnapshot(doc(db(), 'workspaces', wsId), s => cb(s.exists() ? s.data() : null), onErr);
export const setRole = (wsId, uid, role) => updateDoc(doc(db(), 'workspaces', wsId), { [`members.${uid}`]: role });
export const removeMember = (wsId, uid) =>
  updateDoc(doc(db(), 'workspaces', wsId), { [`members.${uid}`]: deleteField(), [`names.${uid}`]: deleteField() });
export const leaveWorkspace = removeMember; // уйти самому — то же, только uid свой
export const renameWorkspace = (wsId, name) => updateDoc(doc(db(), 'workspaces', wsId), { name });

// --- приглашения ---
const inviteId = (wsId, email) => wsId + ':' + email;
export const sendInvite = ({ ws, wsName, email, role, by }) =>
  setDoc(doc(db(), 'invites', inviteId(ws, email)), { ws, wsName, email, role, by, created: Date.now() });
export async function invitesOfWorkspace(wsId) {
  const s = await getDocs(query(collection(db(), 'invites'), where('ws', '==', wsId)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
// Приглашения мне. Нужен подтверждённый email (иначе база не покажет — см. firestore.rules).
export async function myInvites(user) {
  if (!user.verified) return [];
  const s = await getDocs(query(collection(db(), 'invites'), where('email', '==', user.email)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}
export const deleteInvite = id => deleteDoc(doc(db(), 'invites', id));
// Принять: добавить себя в склад с ролью из приглашения, потом убрать приглашение
export async function acceptInvite(user, inv) {
  await updateDoc(doc(db(), 'workspaces', inv.ws), { [`members.${user.uid}`]: inv.role, [`names.${user.uid}`]: user.email });
  await deleteInvite(inv.id);
}
